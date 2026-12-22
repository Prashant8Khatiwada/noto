import { db } from '#lib/server/db/client.js';
import { slugify } from '#lib/utils/slug.js';
import type { ThreadKind } from '#lib/server/generated/prisma/client.js';

export async function listThreads(userId: string) {
	const [threads, notes, open] = await Promise.all([
		db.thread.findMany({
			where: { userId, status: { not: 'ARCHIVED' } },
			orderBy: { lastActivityAt: 'desc' }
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

/** For project pickers and #tag autocomplete. */
export function threadOptions(userId: string) {
	return db.thread.findMany({
		where: { userId, status: { not: 'ARCHIVED' } },
		orderBy: { lastActivityAt: 'desc' },
		select: { id: true, title: true, slug: true }
	});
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
	data: { title: string; kind: ThreadKind; description?: string }
) {
	return db.thread.create({
		data: { ...data, userId, slug: await uniqueSlug(userId, data.title) }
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
