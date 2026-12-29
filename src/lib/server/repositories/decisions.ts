import { record } from '#lib/server/repositories/activity.js';
import { emit } from '#lib/server/repositories/webhooks.js';
import { db } from '#lib/server/db/client.js';
import type { DecisionStatus, Prisma } from '#lib/server/generated/prisma/client.js';
import type { DecisionInput } from '#lib/schemas/decision.js';

type Tx = Prisma.TransactionClient;
type Filters = { status: DecisionStatus | 'ALL'; thread?: string };

const threadLink = { select: { id: true, title: true, slug: true } } as const;
const chainLink = { select: { id: true, title: true, status: true, decidedAt: true } } as const;

async function ownsThread(userId: string, threadId: string | null) {
	if (!threadId) return true;
	return (await db.thread.count({ where: { id: threadId, userId, roadOnly: false } })) > 0;
}

function touchThread(tx: Tx, threadId: string | null) {
	if (!threadId) return Promise.resolve();
	return tx.thread
		.update({ where: { id: threadId }, data: { lastActivityAt: new Date() } })
		.then(() => undefined);
}

export function listDecisions(userId: string, f: Filters) {
	return db.decision.findMany({
		where: {
			userId,
			...(f.status !== 'ALL' && { status: f.status }),
			...(f.thread && { threadId: f.thread })
		},
		orderBy: { decidedAt: 'desc' },
		take: 200,
		include: { thread: threadLink }
	});
}

export function getDecision(userId: string, id: string) {
	return db.decision.findFirst({
		where: { id, userId },
		include: {
			thread: threadLink,
			supersededBy: chainLink,
			supersedes: chainLink,
			closedItems: {
				select: { id: true, type: true, body: true, closedAt: true },
				orderBy: { createdAt: 'asc' }
			}
		}
	});
}

/** The full supersession chain, oldest first, including the decision itself. */
export async function getSupersessionChain(userId: string, id: string) {
	const MAX = 50; // guards against a cycle in bad data
	const chain: { id: string; title: string; status: DecisionStatus; decidedAt: Date }[] = [];

	const start = await db.decision.findFirst({ where: { id, userId }, select: chainLink.select });
	if (!start) return chain;
	chain.push(start);

	// walk back: what did this replace?
	for (let cur = start.id, i = 0; i < MAX; i++) {
		const prev = await db.decision.findFirst({
			where: { supersededById: cur, userId },
			select: chainLink.select
		});
		if (!prev) break;
		chain.unshift(prev);
		cur = prev.id;
	}
	// walk forward: what replaced it?
	for (let cur = start.id, i = 0; i < MAX; i++) {
		const next = await db.decision.findFirst({
			where: { userId, supersedes: { id: cur } },
			select: chainLink.select
		});
		if (!next) break;
		chain.push(next);
		cur = next.id;
	}
	return chain;
}

/**
 * Records a decision. `closes` are open to-dos and questions it settles: they
 * close and point at the decision. Returns null if threadId isn't the user's.
 */
export async function createDecision(userId: string, data: DecisionInput, closes: string[] = []) {
	if (!(await ownsThread(userId, data.threadId))) return null;
	const made = await db.$transaction(async (tx) => {
		const decision = await tx.decision.create({ data: { ...data, userId } });
		// taken together with the decision, so the count is what really closed
		const settled = await tx.item.findMany({
			where: {
				id: { in: closes },
				userId,
				parentId: null,
				status: 'OPEN',
				type: { in: ['TODO', 'LOOP'] }
			},
			select: { id: true }
		});
		const ids = settled.map((i) => i.id);
		if (ids.length) {
			await tx.item.updateMany({
				where: { id: { in: ids } },
				data: {
					status: 'DONE',
					closedAt: new Date(),
					resolution: null,
					closedByDecisionId: decision.id
				}
			});
		}
		await touchThread(tx, data.threadId);
		await record(tx, userId, {
			what: 'decision',
			did: 'created',
			title: data.title,
			detail: data.decision === data.title ? '' : data.decision,
			threadId: data.threadId,
			refId: decision.id
		});
		return { ...decision, closed: ids.length, ids };
	});
	await emit(
		userId,
		'item.closed',
		made.ids.map((id) => ({ id, status: 'DONE', resolution: null }))
	);
	await emit(userId, 'decision.created', [
		{
			id: made.id,
			title: made.title,
			decision: made.decision,
			reasoning: made.reasoning,
			threadId: made.threadId,
			decidedAt: made.decidedAt.toISOString(),
			closed: made.closed
		}
	]);
	return made;
}

/** Returns false if the decision or the new thread isn't this user's. */
export async function updateDecision(userId: string, id: string, data: DecisionInput) {
	if (!(await ownsThread(userId, data.threadId))) return false;
	return db.$transaction(async (tx) => {
		const { count } = await tx.decision.updateMany({ where: { id, userId }, data });
		if (!count) return false;
		await touchThread(tx, data.threadId);
		await record(tx, userId, {
			what: 'decision',
			did: 'edited',
			title: data.title,
			threadId: data.threadId,
			refId: id
		});
		return true;
	});
}

export async function setConsequences(userId: string, id: string, consequences: string | null) {
	return db.$transaction(async (tx) => {
		const d = await tx.decision.findFirst({
			where: { id, userId },
			select: { threadId: true, title: true }
		});
		if (!d) return false;
		await tx.decision.updateMany({ where: { id, userId }, data: { consequences } });
		await touchThread(tx, d.threadId);
		if (consequences)
			await record(tx, userId, {
				what: 'decision',
				did: 'outcome',
				title: d.title,
				detail: consequences,
				threadId: d.threadId,
				refId: id
			});
		return true;
	});
}

/** Only active decisions can be reversed. */
export async function reverseDecision(userId: string, id: string) {
	return db.$transaction(async (tx) => {
		const d = await tx.decision.findFirst({
			where: { id, userId, status: 'ACTIVE' },
			select: { threadId: true, title: true }
		});
		if (!d) return false;
		await tx.decision.updateMany({
			where: { id, userId, status: 'ACTIVE' },
			data: { status: 'REVERSED', reversedAt: new Date() }
		});
		await touchThread(tx, d.threadId);
		await record(tx, userId, {
			what: 'decision',
			did: 'reversed',
			title: d.title,
			threadId: d.threadId,
			refId: id
		});
		return true;
	});
}

/**
 * Creates a new decision that replaces an active one: the old one becomes
 * SUPERSEDED and points at the new one. Returns null if the old decision
 * isn't this user's active decision, or the thread isn't theirs.
 */
export async function supersedeDecision(userId: string, oldId: string, data: DecisionInput) {
	if (!(await ownsThread(userId, data.threadId))) return null;
	return db.$transaction(async (tx) => {
		const old = await tx.decision.findFirst({
			where: { id: oldId, userId, status: 'ACTIVE' },
			select: { id: true, threadId: true, title: true }
		});
		if (!old) return null;

		const created = await tx.decision.create({ data: { ...data, userId } });
		// status check again so two concurrent supersedes can't both win
		const { count } = await tx.decision.updateMany({
			where: { id: old.id, userId, status: 'ACTIVE' },
			data: { status: 'SUPERSEDED', supersededById: created.id }
		});
		if (!count) throw new Error('Decision was changed concurrently');

		await touchThread(tx, data.threadId);
		if (old.threadId !== data.threadId) await touchThread(tx, old.threadId);
		await record(tx, userId, {
			what: 'decision',
			did: 'replaced',
			title: old.title,
			detail: `Now: ${data.title}`,
			threadId: data.threadId,
			refId: created.id
		});
		return created;
	});
}

export function activeThreadDecisions(userId: string, threadId: string) {
	return db.decision.findMany({
		where: { userId, threadId, status: 'ACTIVE' },
		orderBy: { decidedAt: 'desc' },
		select: {
			id: true,
			title: true,
			decision: true,
			reasoning: true,
			decidedAt: true,
			revisitAt: true
		}
	});
}

export function decisionsToRevisit(userId: string) {
	return db.decision.findMany({
		where: { userId, status: 'ACTIVE', revisitAt: { lte: new Date() } },
		orderBy: { revisitAt: 'asc' },
		take: 20,
		select: { id: true, title: true, decision: true, revisitAt: true, thread: threadLink }
	});
}
