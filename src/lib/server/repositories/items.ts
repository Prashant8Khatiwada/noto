import { db } from '#lib/server/db/client.js';
import type { ItemStatus, ItemType, Prisma } from '#lib/server/generated/prisma/client.js';
import type { ParsedItem } from '#lib/capture/parse.js';
import { dayToDate, type Day } from '#lib/utils/day.js';

type Tx = Prisma.TransactionClient;

const threadLink = { select: { id: true, title: true, slug: true } } as const;
const stepSelect = {
	where: { status: { not: 'DROPPED' } },
	orderBy: [{ position: 'asc' }, { createdAt: 'asc' }],
	select: { id: true, body: true, status: true }
} as const satisfies Prisma.Item$childrenArgs;

/** Everything a list row needs. */
export const itemSelect = {
	id: true,
	type: true,
	status: true,
	body: true,
	day: true,
	resolution: true,
	closedAt: true,
	createdAt: true,
	thread: threadLink,
	children: stepSelect
} as const satisfies Prisma.ItemSelect;

export type ItemRowData = Prisma.ItemGetPayload<{ select: typeof itemSelect }>;

const touchThreads = (tx: Tx, ids: Iterable<string>) =>
	Promise.all(
		[...new Set(ids)].map((id) =>
			tx.thread.update({ where: { id }, data: { lastActivityAt: new Date() } })
		)
	);

// ---------------------------------------------------------------- capture

export type CaptureResult =
	{ ok: true; count: number; projects: string[] } | { ok: false; error: string };

/**
 * Saves parsed capture lines. #tags must name one of the user's projects;
 * defaultThreadId (the project page you're on) applies to lines without one.
 * Lines without an @date go on `defaultDay` (today unless you're on another day's page).
 */
export async function captureItems(
	userId: string,
	items: ParsedItem[],
	today: Day,
	defaultThreadId?: string,
	/** the day page you're on, if not today: lines without an @date go there */
	defaultDay: Day = today
): Promise<CaptureResult> {
	if (items.length === 0) return { ok: false, error: 'Write something first' };
	if (items.length > 100)
		return { ok: false, error: 'That is a lot of lines. Add up to 100 at a time.' };

	const slugs = [...new Set(items.flatMap((i) => (i.project ? [i.project] : [])))];
	const threads = await db.thread.findMany({
		where: {
			userId,
			OR: [{ slug: { in: slugs } }, ...(defaultThreadId ? [{ id: defaultThreadId }] : [])]
		},
		select: { id: true, slug: true, title: true }
	});
	const bySlug = new Map(threads.map((t) => [t.slug, t]));
	const missing = slugs.find((s) => !bySlug.has(s));
	if (missing) return { ok: false, error: `No project called #${missing}` };
	if (defaultThreadId && !threads.some((t) => t.id === defaultThreadId)) {
		return { ok: false, error: 'Project not found' };
	}

	const used = new Map<string, string>(); // id -> title, for the toast
	await db.$transaction(async (tx) => {
		for (const item of items) {
			const thread = item.project
				? bySlug.get(item.project)
				: threads.find((t) => t.id === defaultThreadId);
			const day = item.day === undefined ? defaultDay : item.day;
			const base = {
				userId,
				threadId: thread?.id ?? null,
				day: day ? dayToDate(day) : null
			};
			const created = await tx.item.create({
				data: {
					...base,
					type: item.type,
					status: item.type === 'NOTE' ? null : 'OPEN',
					body: item.body
				}
			});
			if (item.steps.length) {
				await tx.item.createMany({
					data: item.steps.map((body, position) => ({
						...base,
						parentId: created.id,
						position,
						type: 'TODO' as const,
						status: 'OPEN' as const,
						body
					}))
				});
			}
			if (thread) used.set(thread.id, thread.title);
		}
		await touchThreads(tx, used.keys());
	});
	return { ok: true, count: items.length, projects: [...used.values()] };
}

// ---------------------------------------------------------------- changes

async function threadOf(tx: Tx, userId: string, id: string) {
	return tx.item.findFirst({ where: { id, userId }, select: { threadId: true, type: true } });
}

/** Done, dropped or reopened. Notes have no status, so they're left alone. */
export async function setItemStatus(
	userId: string,
	id: string,
	status: ItemStatus,
	resolution: string | null = null
) {
	return db.$transaction(async (tx) => {
		const item = await threadOf(tx, userId, id);
		if (!item || item.type === 'NOTE') return false;
		const open = status === 'OPEN';
		await tx.item.updateMany({
			where: { id, userId },
			data: {
				status,
				resolution: open ? null : resolution,
				closedAt: open ? null : new Date(),
				...(open && { closedByDecisionId: null })
			}
		});
		if (item.threadId) await touchThreads(tx, [item.threadId]);
		return true;
	});
}

/** Puts an open item on another day, or on no day (someday). Steps move with it. */
export async function moveItem(userId: string, id: string, day: Day | null) {
	const date = day ? dayToDate(day) : null;
	const [moved] = await db.$transaction([
		db.item.updateMany({ where: { id, userId, parentId: null }, data: { day: date } }),
		db.item.updateMany({ where: { parentId: id, userId }, data: { day: date } })
	]);
	return moved.count > 0;
}

/** Adds a checklist step to a to-do. Only to-dos have steps. */
export async function addStep(userId: string, parentId: string, body: string) {
	return db.$transaction(async (tx) => {
		const parent = await tx.item.findFirst({
			where: { id: parentId, userId, type: 'TODO', parentId: null },
			select: { threadId: true, day: true, _count: { select: { children: true } } }
		});
		if (!parent) return false;
		await tx.item.create({
			data: {
				userId,
				parentId,
				threadId: parent.threadId,
				day: parent.day,
				position: parent._count.children,
				type: 'TODO',
				status: 'OPEN',
				body
			}
		});
		if (parent.threadId) await touchThreads(tx, [parent.threadId]);
		return true;
	});
}

/** Files an item (and its steps) into a project, or takes it out of one (null). */
export async function fileItem(userId: string, id: string, threadId: string | null) {
	if (threadId && !(await db.thread.count({ where: { id: threadId, userId } }))) return false;
	return db.$transaction(async (tx) => {
		const { count } = await tx.item.updateMany({
			where: { id, userId, parentId: null },
			data: { threadId }
		});
		if (!count) return false;
		await tx.item.updateMany({ where: { parentId: id, userId }, data: { threadId } });
		if (threadId) await touchThreads(tx, [threadId]);
		return true;
	});
}

export async function deleteItem(userId: string, id: string) {
	// steps go with it (onDelete: Cascade)
	const { count } = await db.item.deleteMany({ where: { id, userId } });
	return count > 0;
}

// ---------------------------------------------------------------- reads

const topLevel = { parentId: null } as const;
const unfinished = {
	status: 'OPEN',
	type: { in: ['TODO', 'LOOP'] }
} as const satisfies Prisma.ItemWhereInput;

export type OpenFilter = 'ALL' | 'TODO' | 'LOOP';
export type ClosedStatus = 'DONE' | 'DROPPED';

/** Open to-dos and questions, grouped by when they're for. */
export async function openItemsGrouped(userId: string, today: Day, type: OpenFilter) {
	const items = await db.item.findMany({
		where: {
			userId,
			...topLevel,
			...unfinished,
			...(type !== 'ALL' && { type })
		},
		orderBy: [{ day: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
		take: 500,
		select: itemSelect
	});
	const t = dayToDate(today).getTime();
	return {
		earlier: items.filter((i) => i.day && i.day.getTime() < t),
		today: items.filter((i) => i.day?.getTime() === t),
		later: items.filter((i) => i.day && i.day.getTime() > t),
		someday: items.filter((i) => !i.day)
	};
}

export function closedItems(userId: string, status: ClosedStatus, type: OpenFilter) {
	return db.item.findMany({
		where: {
			userId,
			...topLevel,
			status,
			type: type === 'ALL' ? { in: ['TODO', 'LOOP'] } : type
		},
		orderBy: { closedAt: { sort: 'desc', nulls: 'last' } },
		take: 200,
		select: itemSelect
	});
}

export async function itemCounts(userId: string, type: OpenFilter) {
	const rows = await db.item.groupBy({
		by: ['status'],
		where: {
			userId,
			...topLevel,
			type: type === 'ALL' ? { in: ['TODO', 'LOOP'] } : type
		},
		_count: true
	});
	const n = (s: ItemStatus) => rows.find((r) => r.status === s)?._count ?? 0;
	return { OPEN: n('OPEN'), DONE: n('DONE'), DROPPED: n('DROPPED') };
}

/** Everything written for one day, in the order it was written: the day page. */
export function dayItems(userId: string, day: Day) {
	return db.item.findMany({
		where: { userId, ...topLevel, day: dayToDate(day) },
		orderBy: { createdAt: 'asc' },
		take: 500,
		select: itemSelect
	});
}

/** Open to-dos and questions from before `today`: they roll over until closed or moved. */
export function carriedItems(userId: string, today: Day) {
	return db.item.findMany({
		where: { userId, ...topLevel, ...unfinished, day: { lt: dayToDate(today) } },
		orderBy: [{ day: 'asc' }, { createdAt: 'asc' }],
		take: 200,
		select: itemSelect
	});
}

export function countOpen(userId: string) {
	return db.item.count({ where: { userId, ...topLevel, ...unfinished } });
}

/** Notes, newest first, for Knowledge. */
export function listNotes(userId: string, f: { q?: string; project?: string; links?: boolean }) {
	const and: Prisma.ItemWhereInput[] = [];
	if (f.q) and.push({ body: { contains: f.q, mode: 'insensitive' } });
	if (f.links) and.push({ body: { contains: 'http' } });
	return db.item.findMany({
		where: {
			userId,
			type: 'NOTE',
			...topLevel,
			...(f.project && { threadId: f.project }),
			AND: and
		},
		orderBy: { createdAt: 'desc' },
		take: 100,
		select: itemSelect
	});
}

/** A project's notes and its open to-dos and questions. */
export async function projectItems(userId: string, threadId: string) {
	const [notes, open] = await Promise.all([
		db.item.findMany({
			where: { userId, threadId, type: 'NOTE', ...topLevel },
			orderBy: { createdAt: 'desc' },
			take: 100,
			select: itemSelect
		}),
		db.item.findMany({
			where: { userId, threadId, ...topLevel, ...unfinished },
			orderBy: [{ day: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
			select: itemSelect
		})
	]);
	return { notes, open };
}

export type { ItemStatus, ItemType };
