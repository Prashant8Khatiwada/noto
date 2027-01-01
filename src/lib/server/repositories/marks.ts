import type { z } from 'zod';
import type {
	Finished,
	finishSchema,
	Mark,
	markSchema,
	StoppedAt,
	timeSchema
} from '#lib/marks.js';
import { db } from '#lib/server/db/client.js';
import type { Prisma } from '#lib/server/generated/prisma/client.js';
import { beginText, learnFrom } from '#lib/server/repositories/pace.js';
import { stopFor } from '#lib/server/repositories/journal.js';
import { addDays, dayToDate, type Day } from '#lib/utils/day.js';

// What someone marked while reading, and how long they read. Only ever their own.

const MOST = 500;
const DAY = 24 * 60 * 60;

export async function marksOn(userId: string, doc: string) {
	const [marks, time, place, finished, last] = await Promise.all([
		db.readMark.findMany({
			where: { userId, doc },
			orderBy: { start: 'asc' },
			select: {
				id: true,
				kind: true,
				start: true,
				quote: true,
				before: true,
				color: true,
				note: true
			}
		}),
		db.readTime.aggregate({ where: { userId, doc }, _sum: { seconds: true } }),
		db.readPlace.findUnique({
			where: { userId_doc: { userId, doc } },
			select: { start: true, quote: true, into: true }
		}),
		db.readFinish.aggregate({ where: { userId, doc }, _sum: { seconds: true }, _count: true }),
		db.readFinish.findFirst({
			where: { userId, doc },
			orderBy: { finishedAt: 'desc' },
			select: { seconds: true, finishedAt: true }
		})
	]);
	return {
		marks: marks as Mark[],
		/** this time: what was finished before doesn't count */
		seconds: Math.max(0, (time._sum.seconds ?? 0) - (finished._sum.seconds ?? 0)),
		times: finished._count,
		/** how the last time went */
		last: last && { seconds: last.seconds, at: last.finishedAt.toISOString() },
		place
	};
}

export type StepToTick = { id: string; title: string; road: string; path: string };
export type Finishing = {
	/** on their own roads, what the text is for and isn't done */
	steps: StepToTick[];
	/** a stop it belongs to that's done: it can be written about in the journal */
	stop: string | null;
};
export async function beforeFinishing(userId: string, doc: string): Promise<Finishing> {
	const [kind, id] = doc.split(':');
	if (kind !== 'note' && kind !== 'node') return { steps: [], stop: null };
	const nodes = await db.roadNode.findMany({
		where: {
			...(kind === 'node' ? { id } : { reading: { some: { itemId: id, item: { userId } } } }),
			roadmap: { userId }
		},
		take: 20,
		orderBy: { position: 'asc' },
		select: {
			id: true,
			title: true,
			done: true,
			kind: true,
			parentId: true,
			item: { select: { type: true, status: true } },
			_count: { select: { children: true } },
			roadmap: { select: { id: true, thread: { select: { title: true } } } }
		}
	});
	let stop: string | null = null;
	for (const n of nodes) {
		let top = { id: n.id, parentId: n.parentId };
		while (top.parentId)
			top = await db.roadNode.findUniqueOrThrow({
				where: { id: top.parentId },
				select: { id: true, parentId: true }
			});
		if ((await stopFor(userId, top.id))?.done) {
			stop = top.id;
			break;
		}
	}
	return {
		stop,
		steps: nodes
			.filter(
				(n) =>
					// one with steps under it is done by them
					!n._count.children &&
					n.kind !== 'QUESTION' &&
					n.item?.type !== 'LOOP' &&
					!(n.item ? n.item.status === 'DONE' : n.done)
			)
			.slice(0, 5)
			.map((n) => ({
				id: n.id,
				title: n.title,
				road: n.roadmap.thread.title,
				path: `/roadmap/${n.roadmap.id}`
			}))
	};
}

/** Read to the end: in how many seconds. The place goes, so it opens at the top again. */
export async function finishReading(userId: string, f: z.infer<typeof finishSchema>) {
	const { doc, title } = f;
	return db.$transaction(async (tx) => {
		// pressed twice, the second finds nothing left to count
		await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId}::uuid FOR UPDATE`;
		const sum = { where: { userId, doc }, _sum: { seconds: true } } as const;
		const all = (await tx.readTime.aggregate(sum))._sum.seconds ?? 0;
		const before = (await tx.readFinish.aggregate(sum))._sum.seconds ?? 0;
		const seconds = Math.max(0, all - before);
		const { finishedAt } = await tx.readFinish.create({ data: { userId, doc, title, seconds } });
		await tx.readPlace.deleteMany({ where: { userId, doc } });
		const last: Finished = { seconds, at: finishedAt.toISOString() };
		return { last, pace: await learnFrom(tx, userId, doc) };
	});
}

export async function savePlace(userId: string, doc: string, place: StoppedAt | null) {
	if (!place) await db.readPlace.deleteMany({ where: { userId, doc } });
	else
		await db.readPlace.upsert({
			where: { userId_doc: { userId, doc } },
			create: { userId, doc, ...place },
			update: place
		});
}

/** A new mark, or another colour or note for one. */
export async function saveMark(userId: string, mark: z.infer<typeof markSchema>) {
	const { id, color, note, ...rest } = mark;
	const { count } = await db.readMark.updateMany({ where: { id, userId }, data: { color, note } });
	if (count) return true;
	if ((await db.readMark.count({ where: { userId, doc: mark.doc } })) >= MOST) return false;
	// someone else's id is refused by the key
	const made = await db.readMark.createMany({
		data: [{ id, color, note, ...rest, userId }],
		skipDuplicates: true
	});
	return made.count === 1;
}

export async function dropMark(userId: string, id: string) {
	await db.readMark.deleteMany({ where: { id, userId } });
}

export async function addTime(userId: string, t: z.infer<typeof timeSchema>, today: Day) {
	const day = dayToDate(today);
	await beginText(userId, t.doc);
	await db.$executeRaw`
		INSERT INTO "ReadTime" ("userId", doc, day, title, seconds)
		VALUES (${userId}::uuid, ${t.doc}, ${day}::date, ${t.title}, ${t.seconds})
		ON CONFLICT ("userId", doc, day) DO UPDATE
		SET seconds = LEAST(${DAY}, "ReadTime".seconds + EXCLUDED.seconds), title = EXCLUDED.title`;
}

/** After something was deleted: what was marked in it goes too. The time stays, it was read. */
export async function forgetGone(tx: Prisma.TransactionClient, userId: string) {
	const where = {
		userId,
		OR: [{ doc: { startsWith: 'note:' } }, { doc: { startsWith: 'node:' } }]
	};
	const docs = new Set(
		[
			...(await tx.readMark.findMany({ where, distinct: ['doc'], select: { doc: true } })),
			...(await tx.readPlace.findMany({ where, select: { doc: true } }))
		].map((d) => d.doc)
	);
	if (!docs.size) return;
	const ids = (kind: string) =>
		[...docs].flatMap((d) => (d.startsWith(kind) ? [d.slice(kind.length)] : []));
	const select = { id: true };
	const items = await tx.item.findMany({ where: { id: { in: ids('note:') } }, select });
	const nodes = await tx.roadNode.findMany({ where: { id: { in: ids('node:') } }, select });
	for (const i of items) docs.delete(`note:${i.id}`);
	for (const n of nodes) docs.delete(`node:${n.id}`);
	if (!docs.size) return;
	const gone = { userId, doc: { in: [...docs] } };
	await tx.readMark.deleteMany({ where: gone });
	await tx.readPlace.deleteMany({ where: gone });
}

/** For the list of what there is to read: by note, and the last seven days in all. */
export async function readingSoFar(userId: string, noteIds: string[], today: Day) {
	const doc = { in: noteIds.map((id) => `note:${id}`) };
	const [marks, times, finished, latest, week] = await Promise.all([
		db.readMark.groupBy({ by: ['doc'], where: { userId, doc }, _count: true }),
		db.readTime.groupBy({ by: ['doc'], where: { userId, doc }, _sum: { seconds: true } }),
		db.readFinish.groupBy({
			by: ['doc'],
			where: { userId, doc },
			_sum: { seconds: true },
			_count: true
		}),
		db.readFinish.findMany({
			where: { userId, doc },
			distinct: ['doc'],
			orderBy: [{ doc: 'asc' }, { finishedAt: 'desc' }],
			select: { doc: true, seconds: true }
		}),
		db.readTime.aggregate({
			where: { userId, day: { gte: dayToDate(addDays(today, -6)) } },
			_sum: { seconds: true }
		})
	]);
	return {
		week: week._sum.seconds ?? 0,
		of: (id: string) => {
			const all = times.find((t) => t.doc === `note:${id}`)?._sum.seconds ?? 0;
			const done = finished.find((f) => f.doc === `note:${id}`);
			return {
				marks: marks.find((m) => m.doc === `note:${id}`)?._count ?? 0,
				/** this time */
				seconds: Math.max(0, all - (done?._sum.seconds ?? 0)),
				/** read to the end so often */
				times: done?._count ?? 0,
				/** in so many seconds, the last time */
				took: latest.find((f) => f.doc === `note:${id}`)?.seconds ?? 0
			};
		}
	};
}
