import { articleOf, POINTS, proven, sayings, type Answer } from '#lib/journal.js';
import type { RoadNode } from '#lib/outline.js';
import { db } from '#lib/server/db/client.js';
import { record } from '#lib/server/repositories/activity.js';
import { ownRoad, ownRoads } from '#lib/server/repositories/roadmaps.js';
import { walk, walks } from '#lib/server/repositories/walking.js';
import { readQuiz } from '#lib/quiz.js';

// The journal: a page for a stop someone reached, on their own road or on one they walk along.
// Only who wrote it ever sees it: the owner of a road isn't told what others wrote about it.

const select = {
	id: true,
	roadmapId: true,
	nodeId: true,
	road: true,
	stop: true,
	place: true,
	places: true,
	answers: true,
	photoId: true,
	points: true,
	createdAt: true,
	updatedAt: true,
	roadmap: { select: { userId: true, threadId: true, walkers: { select: { userId: true } } } }
} as const;

type Row = NonNullable<Awaited<ReturnType<typeof find>>>;
const find = (userId: string, id: string) =>
	db.journalPage.findFirst({ where: { id, userId }, select });

/** Where a road is for this person; null when they aren't on it any more. */
function roadPath(userId: string, r: Pick<Row, 'roadmapId' | 'roadmap'>) {
	if (!r.roadmap) return null;
	if (r.roadmap.userId === userId) return `/roadmap/${r.roadmapId}`;
	return r.roadmap.walkers.some((w) => w.userId === userId) ? `/roadmap/walk/${r.roadmapId}` : null;
}
function read(userId: string, { roadmap, ...row }: Row) {
	// written by savePage only, from answersSchema
	const answers = row.answers as Answer[];
	return {
		...row,
		answers,
		article: articleOf(answers, row.stop),
		path: roadPath(userId, { roadmap, roadmapId: row.roadmapId })
	};
}

export async function journalPage(userId: string, id: string) {
	const row = await find(userId, id);
	return row && read(userId, row);
}
export type JournalPage = NonNullable<Awaited<ReturnType<typeof journalPage>>>;

/** All of them, newest first, and what they add up to. */
export async function journal(userId: string) {
	const [rows, sum] = await Promise.all([
		db.journalPage.findMany({
			where: { userId },
			orderBy: { createdAt: 'desc' },
			take: 500,
			select
		}),
		db.journalPage.aggregate({ where: { userId }, _sum: { points: true }, _count: true })
	]);
	return {
		count: sum._count,
		points: sum._sum.points ?? 0,
		pages: rows.map((r) => {
			const p = read(userId, r);
			return {
				id: p.id,
				roadmapId: p.roadmapId,
				road: p.road,
				stop: p.stop,
				path: p.path,
				photoId: p.photoId,
				points: p.points,
				createdAt: p.createdAt,
				title: p.article.title,
				begins: sayings(p.article).find((s) => s.id !== 'title')?.text ?? ''
			};
		})
	};
}

/** On each road the last stop they reached, if nothing is written about it yet. */
export async function unwritten(userId: string, most = 3) {
	const [own, along, written] = await Promise.all([
		ownRoads(userId),
		walks(userId),
		db.journalPage.findMany({
			where: { userId, nodeId: { not: null } },
			select: { nodeId: true }
		})
	]);
	const have = new Set(written.map((p) => p.nodeId));
	return [...own, ...along]
		.flatMap(({ title, stages }) => {
			const last = stages.findLast((s) => s.done);
			return last && !have.has(last.id) ? [{ id: last.id, stop: last.title, road: title }] : [];
		})
		.slice(0, most);
}

/** Which stops of a road have a page. */
export function pagesOn(userId: string, roadmapId: string) {
	return db.journalPage.findMany({
		where: { userId, roadmapId, nodeId: { not: null } },
		select: { id: true, nodeId: true, points: true }
	});
}
export type PageOn = Awaited<ReturnType<typeof pagesOn>>[number];

/** The stop to write about, if they're on its road; `done`: they got there. */
export async function stopFor(userId: string, nodeId: string) {
	const node = await db.roadNode.findFirst({
		where: {
			id: nodeId,
			parentId: null,
			roadmap: { OR: [{ userId }, { walkers: { some: { userId } } }] }
		},
		select: {
			roadmapId: true,
			roadmap: { select: { userId: true, threadId: true } },
			journal: { where: { userId }, select: { id: true } },
			quiz: true,
			quizMust: true,
			quizResults: { where: { userId, passedAt: { not: null } }, select: { id: true } }
		}
	});
	if (!node) return null;
	const own = node.roadmap.userId === userId;
	const road: { title: string; stages: RoadNode[] } | null = await (own ? ownRoad : walk)(
		userId,
		node.roadmapId
	);
	const at = road?.stages.findIndex((s) => s.id === nodeId) ?? -1;
	if (!road || at < 0) return null;
	const count = node.quizResults.length ? 0 : readQuiz(node.quiz).length;
	return {
		roadmapId: node.roadmapId,
		/** only of one's own: the project of somebody else is not theirs to see */
		threadId: own ? node.roadmap.threadId : null,
		path: own ? `/roadmap/${node.roadmapId}` : `/roadmap/walk/${node.roadmapId}`,
		road: road.title,
		stop: road.stages[at].title,
		place: at + 1,
		places: road.stages.length,
		done: road.stages[at].done,
		/** the whole road */
		finished: road.stages.every((s) => s.done),
		page: node.journal[0]?.id ?? null,
		/** its quiz, while it isn't answered */
		quiz: count ? { count, must: node.quizMust } : null
	};
}

type Written = { answers: Answer[]; photoId: string | null };
/** Only a picture of their own. */
async function photoOf(userId: string, id: string | null) {
	if (!id) return null;
	const found = await db.attachment.findFirst({
		where: { id, userId, mime: { startsWith: 'image/' } },
		select: { id: true }
	});
	return found?.id ?? null;
}

/** Writes the page of a stop; a second one for the same stop replaces what it says. */
export async function writePage(userId: string, nodeId: string, written: Written) {
	const at = await stopFor(userId, nodeId);
	if (!at) return 'missing' as const;
	if (!at.done) return 'ahead' as const;
	const photoId = await photoOf(userId, written.photoId);
	const data = {
		road: at.road,
		stop: at.stop,
		place: at.place,
		places: at.places,
		answers: written.answers,
		photoId,
		points: proven(written.answers, !!photoId) ? POINTS : 0
	};
	return db.$transaction(async (tx) => {
		const page = await tx.journalPage.upsert({
			where: { userId_nodeId: { userId, nodeId } },
			create: { ...data, userId, nodeId, roadmapId: at.roadmapId },
			update: data,
			select: { id: true, points: true }
		});
		await record(tx, userId, {
			what: 'journal',
			did: at.page ? 'edited' : 'created',
			title: articleOf(written.answers, at.stop).title,
			threadId: at.threadId,
			place: at.road,
			refId: page.id
		});
		return page;
	});
}

export async function changePage(userId: string, id: string, written: Written) {
	const page = await journalPage(userId, id);
	if (!page) return null;
	const photoId = await photoOf(userId, written.photoId);
	const points = proven(written.answers, !!photoId) ? POINTS : 0;
	return db.$transaction(async (tx) => {
		const { count } = await tx.journalPage.updateMany({
			where: { id, userId },
			data: { answers: written.answers, photoId, points }
		});
		if (!count) return null;
		await record(tx, userId, {
			what: 'journal',
			did: 'edited',
			title: articleOf(written.answers, page.stop).title,
			place: page.road,
			refId: id
		});
		return { id, points };
	});
}

export async function deletePage(userId: string, id: string) {
	const page = await journalPage(userId, id);
	if (!page) return false;
	return db.$transaction(async (tx) => {
		const { count } = await tx.journalPage.deleteMany({ where: { id, userId } });
		if (!count) return false;
		await record(tx, userId, {
			what: 'journal',
			did: 'deleted',
			title: page.article.title,
			place: page.road,
			refId: id
		});
		return true;
	});
}
