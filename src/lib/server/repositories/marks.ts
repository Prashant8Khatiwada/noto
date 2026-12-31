import type { z } from 'zod';
import type { Mark, markSchema, timeSchema } from '#lib/marks.js';
import { db } from '#lib/server/db/client.js';
import type { Prisma } from '#lib/server/generated/prisma/client.js';
import { addDays, dayToDate, type Day } from '#lib/utils/day.js';

// What someone marked while reading, and how long they read. Only ever their own.

const MOST = 500;
const DAY = 24 * 60 * 60;

export async function marksOn(userId: string, doc: string) {
	const [marks, time] = await Promise.all([
		db.readMark.findMany({
			where: { userId, doc },
			orderBy: { start: 'asc' },
			select: { id: true, kind: true, start: true, quote: true, before: true, color: true }
		}),
		db.readTime.aggregate({ where: { userId, doc }, _sum: { seconds: true } })
	]);
	return { marks: marks as Mark[], seconds: time._sum.seconds ?? 0 };
}

/** A new mark, or another colour for one. */
export async function saveMark(userId: string, mark: z.infer<typeof markSchema>) {
	const { id, color, ...rest } = mark;
	const { count } = await db.readMark.updateMany({ where: { id, userId }, data: { color } });
	if (count) return true;
	if ((await db.readMark.count({ where: { userId, doc: mark.doc } })) >= MOST) return false;
	// someone else's id is refused by the key
	const made = await db.readMark.createMany({
		data: [{ id, color, ...rest, userId }],
		skipDuplicates: true
	});
	return made.count === 1;
}

export async function dropMark(userId: string, id: string) {
	await db.readMark.deleteMany({ where: { id, userId } });
}

export async function addTime(userId: string, t: z.infer<typeof timeSchema>, today: Day) {
	const day = dayToDate(today);
	await db.$executeRaw`
		INSERT INTO "ReadTime" ("userId", doc, day, title, seconds)
		VALUES (${userId}::uuid, ${t.doc}, ${day}::date, ${t.title}, ${t.seconds})
		ON CONFLICT ("userId", doc, day) DO UPDATE
		SET seconds = LEAST(${DAY}, "ReadTime".seconds + EXCLUDED.seconds), title = EXCLUDED.title`;
}

/** After something was deleted: what was marked in it goes too. The time stays, it was read. */
export async function forgetGone(tx: Prisma.TransactionClient, userId: string) {
	const docs = await tx.readMark.findMany({
		where: { userId, OR: [{ doc: { startsWith: 'note:' } }, { doc: { startsWith: 'node:' } }] },
		distinct: ['doc'],
		select: { doc: true }
	});
	if (!docs.length) return;
	const ids = (kind: string) =>
		docs.flatMap(({ doc }) => (doc.startsWith(kind) ? [doc.slice(kind.length)] : []));
	const select = { id: true };
	const items = await tx.item.findMany({ where: { id: { in: ids('note:') } }, select });
	const nodes = await tx.roadNode.findMany({ where: { id: { in: ids('node:') } }, select });
	const there = new Set([...items.map((i) => `note:${i.id}`), ...nodes.map((n) => `node:${n.id}`)]);
	const gone = docs.map((d) => d.doc).filter((d) => !there.has(d));
	if (gone.length) await tx.readMark.deleteMany({ where: { userId, doc: { in: gone } } });
}

/** For the list of what there is to read: by note, and the last seven days in all. */
export async function readingSoFar(userId: string, noteIds: string[], today: Day) {
	const doc = { in: noteIds.map((id) => `note:${id}`) };
	const [marks, times, week] = await Promise.all([
		db.readMark.groupBy({ by: ['doc'], where: { userId, doc }, _count: true }),
		db.readTime.groupBy({ by: ['doc'], where: { userId, doc }, _sum: { seconds: true } }),
		db.readTime.aggregate({
			where: { userId, day: { gte: dayToDate(addDays(today, -6)) } },
			_sum: { seconds: true }
		})
	]);
	return {
		week: week._sum.seconds ?? 0,
		of: (id: string) => ({
			marks: marks.find((m) => m.doc === `note:${id}`)?._count ?? 0,
			seconds: times.find((t) => t.doc === `note:${id}`)?._sum.seconds ?? 0
		})
	};
}
