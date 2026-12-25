import { db } from '#lib/server/db/client.js';
import { isTaken } from '#lib/server/db/taken.js';
import { emit } from '#lib/server/repositories/webhooks.js';
import { dayToDate, type Day } from '#lib/utils/day.js';
import { slugify } from '#lib/utils/slug.js';
import type { ThreadKind } from '#lib/server/generated/prisma/client.js';

/** Projects for the list page: pinned first, then by activity; or only the archived ones. */
export async function listThreads(userId: string, archived = false) {
	const [threads, notes, open, todos] = await Promise.all([
		db.thread.findMany({
			where: { userId, status: archived ? 'ARCHIVED' : { not: 'ARCHIVED' } },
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
		// to-dos (and their steps) by status, for the progress bar
		db.item.groupBy({
			by: ['threadId', 'status'],
			where: { userId, type: 'TODO', threadId: { not: null }, status: { in: ['OPEN', 'DONE'] } },
			_count: true
		})
	]);
	const count = (rows: { threadId: string | null; _count: number }[], id: string) =>
		rows.find((r) => r.threadId === id)?._count ?? 0;
	const todo = (id: string, status: string) =>
		todos.find((r) => r.threadId === id && r.status === status)?._count ?? 0;
	return threads.map((t) => ({
		...t,
		noteCount: count(notes, t.id),
		openCount: count(open, t.id),
		todoDone: todo(t.id, 'DONE'),
		todoTotal: todo(t.id, 'DONE') + todo(t.id, 'OPEN')
	}));
}

/** Done and total to-dos (steps included) in one project. */
export async function threadProgress(threadId: string) {
	const rows = await db.item.groupBy({
		by: ['status'],
		where: { threadId, type: 'TODO', status: { in: ['OPEN', 'DONE'] } },
		_count: true
	});
	const done = rows.find((r) => r.status === 'DONE')?._count ?? 0;
	return { done, total: done + (rows.find((r) => r.status === 'OPEN')?._count ?? 0) };
}

export function getThreadBySlug(userId: string, slug: string) {
	return db.thread.findUnique({ where: { userId_slug: { userId, slug } } });
}

/** For project pickers, #tag autocomplete and the pinned list in the sidebar. */
export function threadOptions(userId: string) {
	return db.thread.findMany({
		where: { userId, status: { not: 'ARCHIVED' } },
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
	return db.thread.count({ where: { userId, status: 'ARCHIVED' } });
}

export async function setPinned(userId: string, id: string, pinned: boolean) {
	const { count } = await db.thread.updateMany({ where: { id, userId }, data: { pinned } });
	return count > 0;
}

/** Archived projects leave the lists and pickers; nothing in them is deleted. */
export async function setArchived(userId: string, id: string, archived: boolean) {
	const { count } = await db.thread.updateMany({
		where: { id, userId },
		data: archived ? { status: 'ARCHIVED', pinned: false } : { status: 'ACTIVE' }
	});
	return count > 0;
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
	}
) {
	return withSlug(async () =>
		db.thread.create({ data: { ...data, userId, slug: await uniqueSlug(userId, data.title) } })
	);
}

/** Renames a project (its address follows the new name) and/or changes its description. */
export async function updateThread(
	userId: string,
	id: string,
	data: { title: string; description: string | null; category?: string }
) {
	const current = await db.thread.findFirst({ where: { id, userId }, select: { title: true } });
	if (!current) return null;
	// only another way of writing the same name: links to it keep working
	const same = slugify(current.title) === slugify(data.title);
	return withSlug(async () =>
		db.thread.update({
			where: { id },
			data: { ...data, ...(!same && { slug: await uniqueSlug(userId, data.title, id) }) },
			select: { slug: true }
		})
	);
}

/**
 * Deletes a project with its roadmap. To-dos that were only written by drawing the road go
 * with it, unless something was done with them; the rest is kept, just no longer in a
 * project (onDelete: SetNull). Its next-step history goes as well.
 */
export async function deleteThread(userId: string, id: string) {
	return db.$transaction(async (tx) => {
		const untouched = {
			userId,
			threadId: id,
			fromRoad: true,
			status: 'OPEN',
			day: null,
			children: { none: {} }
		} as const;
		await tx.item.deleteMany({ where: { ...untouched, parentId: { not: null } } });
		await tx.item.deleteMany({ where: untouched });
		return (await tx.thread.deleteMany({ where: { id, userId } })).count > 0;
	});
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
		return id;
	});
	await emit(userId, 'item.closed', [{ id, status: 'DONE', resolution: null }]);
	return true;
}
