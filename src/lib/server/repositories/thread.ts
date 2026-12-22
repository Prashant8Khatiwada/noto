import { db } from '#lib/server/db/client.js';
import { slugify } from '#lib/utils/slug.js';
import type { ThreadKind } from '#lib/server/generated/prisma/client.js';

/** Projects for the list page: pinned first, then by activity; or only the archived ones. */
export async function listThreads(userId: string, archived = false) {
	const [threads, notes, open] = await Promise.all([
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
		})
	]);
	const count = (rows: { threadId: string | null; _count: number }[], id: string) =>
		rows.find((r) => r.threadId === id)?._count ?? 0;
	return threads.map((t) => ({
		...t,
		noteCount: count(notes, t.id),
		openCount: count(open, t.id)
	}));
}

export function getThreadBySlug(userId: string, slug: string) {
	return db.thread.findUnique({ where: { userId_slug: { userId, slug } } });
}

/** For project pickers, #tag autocomplete and the pinned list in the sidebar. */
export function threadOptions(userId: string) {
	return db.thread.findMany({
		where: { userId, status: { not: 'ARCHIVED' } },
		orderBy: [{ pinned: 'desc' }, { lastActivityAt: 'desc' }],
		select: { id: true, title: true, slug: true, pinned: true }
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

async function uniqueSlug(userId: string, title: string) {
	const base = slugify(title);
	let slug = base;
	for (let i = 2; await db.thread.findUnique({ where: { userId_slug: { userId, slug } } }); i++) {
		slug = `${base}-${i}`;
	}
	return slug;
}

export async function createThread(
	userId: string,
	data: { title: string; kind: ThreadKind; description?: string; nextStep?: string }
) {
	return db.thread.create({
		data: { ...data, userId, slug: await uniqueSlug(userId, data.title) }
	});
}

/** Renames a project (its address follows the new name) and/or changes its description. */
export async function updateThread(
	userId: string,
	id: string,
	data: { title: string; description: string | null }
) {
	const current = await db.thread.findFirst({ where: { id, userId }, select: { title: true } });
	if (!current) return null;
	const slug = current.title === data.title ? undefined : await uniqueSlug(userId, data.title);
	return db.thread.update({
		where: { id },
		data: { ...data, ...(slug && { slug }) },
		select: { slug: true }
	});
}

/**
 * Deletes a project. Its notes, to-dos and decisions are kept, just no longer
 * in a project (onDelete: SetNull); its next-step history goes with it.
 */
export async function deleteThread(userId: string, id: string) {
	const { count } = await db.thread.deleteMany({ where: { id, userId } });
	return count > 0;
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
