import { KEEP, listed, type Contents, type Keep } from '#lib/activity.js';
import { countRoad, readRoad } from '#lib/outline.js';
import { db } from '#lib/server/db/client.js';
import { isTaken } from '#lib/server/db/taken.js';
import { record } from '#lib/server/repositories/activity.js';
import { forgetGone } from '#lib/server/repositories/marks.js';
import { emit } from '#lib/server/repositories/webhooks.js';
import { dayToDate, type Day } from '#lib/utils/day.js';
import { slugify } from '#lib/utils/slug.js';
import type { Prisma, ThreadKind } from '#lib/server/generated/prisma/client.js';

/**
 * How far along the roads of these projects are, counted as the roads themselves say it:
 * a project and its roadmap never give two different numbers.
 */
async function roadCounts(where: Prisma.RoadmapWhereInput) {
	const roads = await db.roadmap.findMany({
		where,
		select: {
			threadId: true,
			nodes: {
				orderBy: { position: 'asc' },
				select: {
					id: true,
					parentId: true,
					kind: true,
					title: true,
					url: true,
					label: true,
					icon: true,
					done: true,
					item: { select: { id: true, type: true, status: true } }
				}
			}
		}
	});
	return new Map(
		roads.map((r) => [r.threadId, countRoad(readRoad(r.nodes.map((n) => ({ ...n, note: '' }))))])
	);
}

/** Projects for the list page: pinned first, then by activity; or only the archived ones. */
export async function listThreads(userId: string, archived = false) {
	const [threads, notes, open, todos, roads] = await Promise.all([
		db.thread.findMany({
			where: { userId, roadOnly: false, status: archived ? 'ARCHIVED' : { not: 'ARCHIVED' } },
			orderBy: [{ pinned: 'desc' }, { lastActivityAt: 'desc' }]
		}),
		db.item.groupBy({
			by: ['threadId'],
			where: { userId, type: 'NOTE', parentId: null, threadId: { not: null } },
			_count: true
		}),
		db.item.groupBy({
			by: ['threadId'],
			where: {
				userId,
				status: 'OPEN',
				type: { in: ['TODO', 'LOOP'] },
				parentId: null,
				threadId: { not: null }
			},
			_count: true
		}),
		// to-dos (and their steps) that aren't on the road, by status, for the progress bar
		db.item.groupBy({
			by: ['threadId', 'status'],
			where: {
				userId,
				type: 'TODO',
				nodeId: null,
				threadId: { not: null },
				status: { in: ['OPEN', 'DONE'] }
			},
			_count: true
		}),
		roadCounts({ userId })
	]);
	const count = (rows: { threadId: string | null; _count: number }[], id: string) =>
		rows.find((r) => r.threadId === id)?._count ?? 0;
	const todo = (id: string, status: string) =>
		todos.find((r) => r.threadId === id && r.status === status)?._count ?? 0;
	return threads.map((t) => ({
		...t,
		noteCount: count(notes, t.id),
		openCount: count(open, t.id),
		todoDone: todo(t.id, 'DONE') + (roads.get(t.id)?.done ?? 0),
		todoTotal: todo(t.id, 'DONE') + todo(t.id, 'OPEN') + (roads.get(t.id)?.total ?? 0)
	}));
}

/** Done and total in one project: its road, and the to-dos (steps included) beside it. */
export async function threadProgress(threadId: string) {
	const [rows, roads] = await Promise.all([
		db.item.groupBy({
			by: ['status'],
			where: { threadId, type: 'TODO', nodeId: null, status: { in: ['OPEN', 'DONE'] } },
			_count: true
		}),
		roadCounts({ threadId })
	]);
	const road = roads.get(threadId) ?? { done: 0, total: 0 };
	const done = rows.find((r) => r.status === 'DONE')?._count ?? 0;
	const open = rows.find((r) => r.status === 'OPEN')?._count ?? 0;
	return { done: done + road.done, total: done + open + road.total };
}

export function getThreadBySlug(userId: string, slug: string) {
	return db.thread.findUnique({ where: { userId_slug: { userId, slug } } });
}

/** For project pickers, #tag autocomplete and the pinned list in the sidebar. */
export function threadOptions(userId: string) {
	return db.thread.findMany({
		where: { userId, roadOnly: false, status: { not: 'ARCHIVED' } },
		orderBy: [{ pinned: 'desc' }, { lastActivityAt: 'desc' }],
		select: {
			id: true,
			title: true,
			description: true,
			category: true,
			slug: true,
			pinned: true,
			roadmap: { select: { id: true } }
		}
	});
}

export function countArchived(userId: string) {
	return db.thread.count({ where: { userId, roadOnly: false, status: 'ARCHIVED' } });
}

export async function setPinned(userId: string, id: string, pinned: boolean) {
	const { count } = await db.thread.updateMany({ where: { id, userId }, data: { pinned } });
	return count > 0;
}

/** Archived projects leave the lists and pickers; nothing in them is deleted. */
export async function setArchived(userId: string, id: string, archived: boolean) {
	return db.$transaction(async (tx) => {
		const thread = await tx.thread.findFirst({ where: { id, userId }, select: { title: true } });
		if (!thread) return false;
		await tx.thread.update({
			where: { id },
			data: archived ? { status: 'ARCHIVED', pinned: false } : { status: 'ACTIVE' }
		});
		const did = archived ? 'archived' : 'restored';
		await record(tx, userId, {
			what: 'project',
			did,
			title: thread.title,
			threadId: id,
			refId: id
		});
		return true;
	});
}

/** A free address for this name. `own`: the project it's for, which may keep its own. */
async function uniqueSlug(userId: string, title: string, own?: string) {
	const base = slugify(title);
	for (let i = 1; ; i++) {
		const slug = i === 1 ? base : `${base}-${i}`;
		const at = await db.thread.findUnique({
			where: { userId_slug: { userId, slug } },
			select: { id: true }
		});
		if (!at || at.id === own) return slug;
	}
}

/** Tries again when another project took the address at the same moment. */
async function withSlug<T>(save: () => Promise<T>): Promise<T> {
	for (let tries = 0; ; tries++) {
		try {
			return await save();
		} catch (e) {
			if (!isTaken(e) || tries >= 4) throw e;
		}
	}
}

export async function createThread(
	userId: string,
	data: {
		title: string;
		kind: ThreadKind;
		category?: string;
		description?: string;
		nextStep?: string;
	},
	/** it's made to hold a roadmap, which is what gets into the log */
	quiet = false
) {
	const made = await withSlug(async () =>
		db.thread.create({ data: { ...data, userId, slug: await uniqueSlug(userId, data.title) } })
	);
	if (!quiet)
		await record(db, userId, {
			what: 'project',
			did: 'created',
			title: made.title,
			threadId: made.id,
			refId: made.id
		});
	return made;
}

/** Renames a project (its address follows the new name) and/or changes its description. */
export async function updateThread(
	userId: string,
	id: string,
	data: { title: string; description: string | null; category?: string }
) {
	const current = await db.thread.findFirst({
		where: { id, userId },
		select: { title: true, description: true }
	});
	if (!current) return null;
	// only another way of writing the same name: links to it keep working
	const same = slugify(current.title) === slugify(data.title);
	const saved = await withSlug(async () =>
		db.thread.update({
			where: { id },
			data: { ...data, ...(!same && { slug: await uniqueSlug(userId, data.title, id) }) },
			select: { slug: true }
		})
	);
	const about = { title: data.title, threadId: id, refId: id };
	if (current.title !== data.title)
		await record(db, userId, {
			what: 'project',
			did: 'renamed',
			detail: `It was “${current.title}”`,
			...about
		});
	else if (current.description !== data.description)
		await record(db, userId, { what: 'project', did: 'edited', ...about });
	return saved;
}

/** Nothing was done with it since the road wrote it. */
const untouched = {
	fromRoad: true,
	status: 'OPEN',
	day: null,
	children: { none: {} }
} as const satisfies Prisma.ItemWhereInput;
const notOnRoad = {
	nodeId: null,
	children: { none: { nodeId: { not: null } } }
} as const satisfies Prisma.ItemWhereInput;
const asked = { in: ['TODO', 'LOOP'] } satisfies Prisma.ItemWhereInput['type'];

/** What there is to keep or lose when this project is deleted. */
export async function contentsOf(userId: string, threadId: string): Promise<Contents | null> {
	const thread = await db.thread.findFirst({
		where: { id: threadId, userId },
		select: {
			roadOnly: true,
			roadmap: { select: { id: true } },
			published: { select: { live: true } }
		}
	});
	if (!thread) return null;
	const mine = { userId, threadId, parentId: null };
	const [notes, decisions, todos, onRoad] = await Promise.all([
		db.item.count({ where: { ...mine, ...notOnRoad, type: 'NOTE' } }),
		db.decision.count({ where: { userId, threadId } }),
		db.item.count({ where: { ...mine, ...notOnRoad, type: asked } }),
		db.item.findMany({
			where: { ...mine, NOT: notOnRoad },
			select: {
				fromRoad: true,
				status: true,
				day: true,
				children: { select: { fromRoad: true, status: true, day: true } }
			}
		})
	]);
	const touched = (i: { fromRoad: boolean; status: string | null; day: Date | null }) =>
		!i.fromRoad || i.status !== 'OPEN' || !!i.day;
	return {
		roadOnly: thread.roadOnly,
		road: !!thread.roadmap,
		published: !!thread.published?.live,
		notes,
		decisions,
		todos,
		roadTodos: onRoad.filter((i) => touched(i) || i.children.some(touched)).length
	};
}

/**
 * Deletes a project. What isn't in `keep` goes for good; what is stays, just no longer in
 * a project. A roadmap that's kept takes its own to-dos with it: the row stays to hold them,
 * out of every list of projects (`roadOnly`). Without its roadmap, the to-dos that were only
 * written by drawing it go too, unless something was done with them.
 */
export async function deleteThread(userId: string, id: string, keep: readonly Keep[] = KEEP) {
	return db.$transaction(
		async (tx) => {
			const thread = await tx.thread.findFirst({
				where: { id, userId },
				select: { title: true, roadOnly: true, roadmap: { select: { id: true } } }
			});
			if (!thread) return null;
			const { title } = thread;
			const road = (keep.includes('roadmap') && thread.roadmap?.id) || null;
			const mine = { userId, threadId: id, parentId: null, ...(road && notOnRoad) };
			if (!keep.includes('notes')) await tx.item.deleteMany({ where: { ...mine, type: 'NOTE' } });
			if (!keep.includes('todos')) await tx.item.deleteMany({ where: { ...mine, type: asked } });
			else if (!road) {
				const steps = { userId, threadId: id, parentId: { not: null } };
				await tx.item.deleteMany({ where: { ...steps, ...untouched } });
				await tx.item.deleteMany({ where: { ...mine, ...untouched } });
			}
			if (!keep.includes('decisions'))
				await tx.decision.deleteMany({ where: { userId, threadId: id } });
			const kept = listed({
				road: !!road,
				notes: await tx.item.count({ where: { ...mine, type: 'NOTE' } }),
				decisions: await tx.decision.count({ where: { userId, threadId: id } }),
				todos: await tx.item.count({ where: { ...mine, type: asked } })
			});
			if (road) {
				await letGo(tx, userId, id);
				// who could see the project can't any more; who walks the road stays on it
				const where = { threadId: id };
				await tx.shareLink.deleteMany({ where });
				await tx.projectMember.deleteMany({ where });
				await tx.comment.deleteMany({ where });
				await tx.threadEvent.deleteMany({ where });
				await tx.thread.update({
					where: { id },
					data: { roadOnly: true, pinned: false, nextStep: null, status: 'ACTIVE' }
				});
			} else await tx.thread.delete({ where: { id } });
			await forgetGone(tx, userId);
			await record(tx, userId, {
				what: thread.roadOnly ? 'roadmap' : 'project',
				did: 'deleted',
				title,
				detail: kept ? `Kept ${kept}` : 'With everything in it',
				threadId: id,
				place: title,
				refId: id
			} as const);
			return { road };
		},
		{ timeout: 20_000 }
	);
}

/** Takes everything that isn't on the road out of a project. */
export async function letGo(tx: Prisma.TransactionClient, userId: string, threadId: string) {
	const free = { userId, threadId, parentId: null, ...notOnRoad };
	await tx.item.updateMany({ where: { userId, threadId, parent: free }, data: { threadId: null } });
	await tx.item.updateMany({ where: free, data: { threadId: null } });
	await tx.decision.updateMany({ where: { userId, threadId }, data: { threadId: null } });
}

/** A roadmap whose project was deleted becomes a project again. */
export async function reviveThread(userId: string, id: string, tx: Prisma.TransactionClient = db) {
	const thread = await tx.thread.findFirst({
		where: { id, userId, roadOnly: true },
		select: { title: true }
	});
	if (!thread) return false;
	await tx.thread.update({ where: { id }, data: { roadOnly: false, lastActivityAt: new Date() } });
	await record(tx, userId, {
		what: 'project',
		did: 'revived',
		title: thread.title,
		threadId: id,
		refId: id
	});
	return true;
}

/** Sets the next step and, when it actually changed, records it in the project's history. */
export function updateNextStep(userId: string, threadId: string, nextStep: string | null) {
	return db.$transaction(async (tx) => {
		const current = await tx.thread.findFirst({
			where: { id: threadId, userId },
			select: { nextStep: true }
		});
		if (!current) return false;
		await tx.thread.update({
			where: { id: threadId },
			data: { nextStep, lastActivityAt: new Date() }
		});
		if (current.nextStep !== nextStep) {
			await tx.threadEvent.create({
				data: { userId, threadId, type: 'NEXT_STEP', text: nextStep }
			});
			if (nextStep)
				await record(tx, userId, { what: 'project', did: 'next', title: nextStep, threadId });
		}
		return true;
	});
}

/**
 * The next step is done: it's kept as a finished to-do (or, when it names an open
 * to-do, that one is finished) and the place is free for the next one.
 */
export async function finishNextStep(userId: string, threadId: string, today: Day) {
	const thread = await db.thread.findFirst({
		where: { id: threadId, userId },
		select: { nextStep: true }
	});
	const text = thread?.nextStep;
	if (!text) return false;
	const id = await db.$transaction(async (tx) => {
		const same = await tx.item.findFirst({
			where: { userId, threadId, type: 'TODO', status: 'OPEN', parentId: null, body: text },
			select: { id: true }
		});
		const closed = { status: 'DONE', closedAt: new Date() } as const;
		const { id } = same
			? await tx.item.update({ where: { id: same.id }, data: closed })
			: await tx.item.create({
					data: { userId, threadId, type: 'TODO', body: text, day: dayToDate(today), ...closed }
				});
		await tx.thread.update({
			where: { id: threadId },
			data: { nextStep: null, lastActivityAt: new Date() }
		});
		await record(tx, userId, { what: 'todo', did: 'done', title: text, threadId, refId: id });
		return id;
	});
	await emit(userId, 'item.closed', [{ id, status: 'DONE', resolution: null }]);
	return true;
}
