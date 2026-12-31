import { splitNote, noteLabel, notePreview } from '#lib/reference.js';
import { LONG } from '#lib/docs.js';
import { everyNode } from '#lib/outline.js';
import { db } from '#lib/server/db/client.js';
import { Prisma } from '#lib/server/generated/prisma/client.js';
import { ownRoads } from '#lib/server/repositories/roadmaps.js';
import { walks } from '#lib/server/repositories/walking.js';

// Notes to read, and the steps of a road they are for. A note stays one note, on as many steps
// as one likes, or on none. Only its writer ever sees it there, also on a road walked together.
// The texts can be very long, so lists hold how they begin and only the reader gets all of it.

const BEGINS = 600;
/** about six letters a word, 220 words a minute */
const minutes = (length: number) => Math.max(1, Math.round(length / 1300));

const mine = (userId: string): Prisma.RoadmapWhereInput => ({
	OR: [{ userId }, { walkers: { some: { userId } } }]
});

/** What is attached to the lines of a road. */
export async function readingOn(userId: string, roadmapId: string) {
	const rows = await db.$queryRaw<{ nodeId: string; id: string; begins: string; length: number }[]>`
		SELECT s."nodeId", i.id, left(i.body, ${BEGINS}) AS begins, length(i.body) AS length
		FROM "StepNote" s
		JOIN "Item" i ON i.id = s."itemId"
		JOIN "RoadNode" n ON n.id = s."nodeId"
		WHERE n."roadmapId" = ${roadmapId}::uuid AND i."userId" = ${userId}::uuid AND i.type = 'NOTE'
		ORDER BY s."createdAt"`;
	return rows.map((r) => ({
		nodeId: r.nodeId,
		id: r.id,
		title: noteLabel(r.begins),
		minutes: minutes(r.length)
	}));
}
export type StepReading = Awaited<ReturnType<typeof readingOn>>[number];

/**
 * Notes, the latest first. `only: 'reading'`: the long ones and those on a step; otherwise all of
 * them, to choose from.
 */
export async function readingList(userId: string, f: { q?: string; only?: 'reading' }) {
	const like = `%${(f.q ?? '').replace(/[\\%_]/g, '\\$&')}%`;
	const rows = await db.$queryRaw<
		{ id: string; begins: string; length: number; project: string | null }[]
	>`
		SELECT i.id, left(i.body, ${BEGINS}) AS begins, length(i.body) AS length, t.title AS project
		FROM "Item" i LEFT JOIN "Thread" t ON t.id = i."threadId" AND NOT t."roadOnly"
		WHERE i."userId" = ${userId}::uuid AND i.type = 'NOTE' AND i."parentId" IS NULL
			${f.q ? Prisma.sql`AND i.body ILIKE ${like}` : Prisma.empty}
			${
				f.only
					? Prisma.sql`AND (length(i.body) > ${LONG}
						OR EXISTS (SELECT 1 FROM "StepNote" s WHERE s."itemId" = i.id))`
					: Prisma.empty
			}
		ORDER BY i."createdAt" DESC, i.id
		LIMIT 100`;
	const on = await db.stepNote.findMany({
		where: { itemId: { in: rows.map((r) => r.id) }, node: { roadmap: mine(userId) } },
		orderBy: { createdAt: 'asc' },
		select: {
			itemId: true,
			node: {
				select: {
					id: true,
					title: true,
					roadmap: { select: { id: true, userId: true, thread: { select: { title: true } } } }
				}
			}
		}
	});
	return rows.map((r) => ({
		id: r.id,
		title: noteLabel(r.begins),
		begins: notePreview(r.begins).slice(0, 220),
		minutes: minutes(r.length),
		long: r.length > LONG,
		project: r.project,
		steps: on
			.filter((s) => s.itemId === r.id)
			.map(({ node }) => ({
				id: node.id,
				title: node.title,
				road: node.roadmap.thread.title,
				path:
					node.roadmap.userId === userId
						? `/roadmap/${node.roadmap.id}?stop=${node.id}`
						: `/roadmap/walk/${node.roadmap.id}`
			}))
	}));
}
export type ReadingRow = Awaited<ReturnType<typeof readingList>>[number];

/** All of one note. */
export async function noteText(userId: string, id: string) {
	const note = await db.item.findFirst({
		where: { id, userId, type: 'NOTE' },
		select: { id: true, body: true, createdAt: true }
	});
	return note && { ...note, title: noteLabel(note.body), text: splitNote(note.body).text };
}

/** Every line a note can go on, by road, and those this one is on. */
export async function stepsFor(userId: string, noteId: string) {
	const [own, along, on] = await Promise.all([
		ownRoads(userId),
		walks(userId),
		db.stepNote.findMany({
			where: { itemId: noteId, item: { userId } },
			select: { nodeId: true }
		})
	]);
	return {
		on: on.map((s) => s.nodeId),
		roads: [...own, ...along].map(({ id, title, stages }) => ({
			id,
			title,
			steps: stages.flatMap((stop) =>
				everyNode([stop]).map((n) => ({
					id: n.id,
					title: n.title,
					/** the stop it's a step of */
					stop: n === stop ? null : stop.title
				}))
			)
		}))
	};
}
export type StepChoice = Awaited<ReturnType<typeof stepsFor>>;

/** Puts a note on a line of a road, or takes it off. */
export async function attachNote(userId: string, itemId: string, nodeId: string, on: boolean) {
	const [note, node] = await Promise.all([
		db.item.findFirst({ where: { id: itemId, userId, type: 'NOTE' }, select: { id: true } }),
		db.roadNode.findFirst({ where: { id: nodeId, roadmap: mine(userId) }, select: { id: true } })
	]);
	if (!note || !node) return false;
	if (on)
		await db.stepNote.upsert({
			where: { nodeId_itemId: { nodeId, itemId } },
			create: { nodeId, itemId },
			update: {}
		});
	else await db.stepNote.deleteMany({ where: { nodeId, itemId } });
	return true;
}
