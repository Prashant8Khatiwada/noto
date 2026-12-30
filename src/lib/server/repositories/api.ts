import type { ItemStatus, ItemType, Prisma } from '#lib/server/generated/prisma/client.js';
import { db } from '#lib/server/db/client.js';
import { dateToDay } from '#lib/utils/day.js';

// Read models for the public API: plain JSON, stable field names.

const itemSelect = {
	id: true,
	type: true,
	status: true,
	body: true,
	tags: true,
	day: true,
	resolution: true,
	createdAt: true,
	closedAt: true,
	thread: { select: { slug: true } },
	children: {
		where: { type: 'TODO' },
		orderBy: { position: 'asc' },
		select: { id: true, body: true, status: true }
	}
} satisfies Prisma.ItemSelect;

type Row = Prisma.ItemGetPayload<{ select: typeof itemSelect }>;

export const itemJson = (i: Row) => ({
	id: i.id,
	type: i.type === 'LOOP' ? 'question' : i.type.toLowerCase(),
	status: i.status?.toLowerCase() ?? null,
	body: i.body,
	tags: i.tags,
	project: i.thread?.slug ?? null,
	day: i.day ? dateToDay(i.day) : null,
	resolution: i.resolution,
	steps: i.children.map((s) => ({ id: s.id, body: s.body, done: s.status === 'DONE' })),
	createdAt: i.createdAt.toISOString(),
	closedAt: i.closedAt?.toISOString() ?? null
});

export type ItemQuery = {
	type?: ItemType;
	status?: ItemStatus;
	project?: string;
	tag?: string;
	/** the last line of the page before: when it was written, and which it was */
	before?: { at: Date; id?: string };
	limit: number;
};

const cursor = (i: { id: string; createdAt: Date }) => `${i.createdAt.toISOString()}_${i.id}`;

/** Newest first. `next` is the cursor for the following page (pass it as ?before=). */
export async function apiItems(userId: string, q: ItemQuery) {
	const rows = await db.item.findMany({
		where: {
			userId,
			parentId: null,
			...(q.type && { type: q.type }),
			...(q.status && { status: q.status }),
			...(q.project && { thread: { slug: q.project, userId } }),
			...(q.tag && { tags: { has: q.tag } }),
			// several lines can be written at the same moment, so the time alone would skip some
			...(q.before && {
				OR: [
					{ createdAt: { lt: q.before.at } },
					...(q.before.id ? [{ createdAt: q.before.at, id: { lt: q.before.id } }] : [])
				]
			})
		},
		orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
		take: q.limit + 1,
		select: itemSelect
	});
	const page = rows.slice(0, q.limit);
	return {
		items: page.map(itemJson),
		next: rows.length > q.limit ? cursor(page.at(-1)!) : null
	};
}

export async function apiItem(userId: string, id: string) {
	const row = await db.item.findFirst({
		where: { id, userId, parentId: null },
		select: itemSelect
	});
	return row ? itemJson(row) : null;
}

export async function apiProjects(userId: string) {
	const rows = await db.thread.findMany({
		where: { userId, roadOnly: false },
		orderBy: { lastActivityAt: 'desc' },
		select: {
			id: true,
			slug: true,
			title: true,
			description: true,
			nextStep: true,
			status: true,
			pinned: true,
			lastActivityAt: true,
			createdAt: true
		}
	});
	return rows.map((t) => ({
		...t,
		status: t.status.toLowerCase(),
		lastActivityAt: t.lastActivityAt.toISOString(),
		createdAt: t.createdAt.toISOString()
	}));
}

export async function apiDecisions(userId: string, project?: string) {
	const rows = await db.decision.findMany({
		where: { userId, ...(project && { thread: { slug: project, userId } }) },
		orderBy: { decidedAt: 'desc' },
		take: 200,
		select: {
			id: true,
			title: true,
			decision: true,
			reasoning: true,
			alternatives: true,
			consequences: true,
			status: true,
			decidedAt: true,
			revisitAt: true,
			thread: { select: { slug: true } }
		}
	});
	return rows.map(({ thread, ...d }) => ({
		...d,
		status: d.status.toLowerCase(),
		project: thread?.slug ?? null,
		decidedAt: d.decidedAt.toISOString(),
		revisitAt: d.revisitAt?.toISOString() ?? null
	}));
}
