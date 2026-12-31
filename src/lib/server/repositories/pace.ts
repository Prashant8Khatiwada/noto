import { paceOf, REMEMBERED, type Pace, type Read } from '#lib/pace.js';
import { db } from '#lib/server/db/client.js';
import type { Prisma } from '#lib/server/generated/prisma/client.js';

type Db = Prisma.TransactionClient;

/** How fast someone reads, as far as it's known. */
export async function readingPace(userId: string, tx: Db = db): Promise<Pace> {
	const p = await tx.readPace.findUnique({ where: { userId } });
	return paceOf(p?.words, p?.seconds);
}

/** The texts they began, each with the pace its length is told in: that one doesn't change. */
export async function begunTexts(userId: string): Promise<Record<string, number>> {
	const all = await db.readBegun.findMany({ where: { userId }, select: { doc: true, wpm: true } });
	return Object.fromEntries(all.map((b) => [b.doc, b.wpm]));
}

/** A piece of a text was read, or it's only begun. It counts once the text is finished. */
export async function beginText(
	userId: string,
	doc: string,
	read: Read = { words: 0, seconds: 0 }
) {
	const { wpm } = await readingPace(userId);
	await db.$executeRaw`
		INSERT INTO "ReadBegun" AS b ("userId", doc, wpm, words, seconds)
		VALUES (${userId}::uuid, ${doc}, ${wpm}, ${read.words}::float8, ${read.seconds}::float8)
		ON CONFLICT ("userId", doc) DO UPDATE SET
			words = b.words + EXCLUDED.words, seconds = b.seconds + EXCLUDED.seconds`;
}

/** The text is finished: how it was read tells how long the next ones take. */
export async function learnFrom(tx: Db, userId: string, doc: string): Promise<Pace> {
	const read = await tx.readBegun.findUnique({ where: { userId_doc: { userId, doc } } });
	if (!read?.seconds) return readingPace(userId, tx);
	await tx.readBegun.update({
		where: { userId_doc: { userId, doc } },
		data: { words: 0, seconds: 0 }
	});
	// what's older weighs less and less
	const [p] = await tx.$queryRaw<{ words: number; seconds: number }[]>`
		INSERT INTO "ReadPace" AS p ("userId", words, seconds)
		VALUES (${userId}::uuid,
			${read.words}::float8 * LEAST(1, ${REMEMBERED}::float8 / ${read.seconds}::float8),
			LEAST(${REMEMBERED}::float8, ${read.seconds}::float8))
		ON CONFLICT ("userId") DO UPDATE SET
			words = (p.words + EXCLUDED.words) * LEAST(1, ${REMEMBERED}::float8 / (p.seconds + EXCLUDED.seconds)),
			seconds = LEAST(${REMEMBERED}::float8, p.seconds + EXCLUDED.seconds)
		RETURNING words, seconds`;
	return paceOf(p.words, p.seconds);
}

export async function forgetPace(userId: string) {
	await db.$transaction([
		db.readPace.deleteMany({ where: { userId } }),
		db.readBegun.updateMany({ where: { userId }, data: { words: 0, seconds: 0 } })
	]);
}
