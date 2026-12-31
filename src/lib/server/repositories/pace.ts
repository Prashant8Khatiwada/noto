import { paceOf, REMEMBERED, type Pace, type Read } from '#lib/pace.js';
import { db } from '#lib/server/db/client.js';

/** How fast someone reads, as far as it's known. */
export async function readingPace(userId: string): Promise<Pace> {
	const p = await db.readPace.findUnique({ where: { userId } });
	return paceOf(p?.words, p?.seconds);
}

export async function learnPace(userId: string, read: Read): Promise<Pace> {
	// what's older weighs less and less
	const [p] = await db.$queryRaw<{ words: number; seconds: number }[]>`
		INSERT INTO "ReadPace" AS p ("userId", words, seconds)
		VALUES (${userId}::uuid, ${read.words}::float8, ${read.seconds}::float8)
		ON CONFLICT ("userId") DO UPDATE SET
			words = (p.words + EXCLUDED.words) * LEAST(1, ${REMEMBERED}::float8 / (p.seconds + EXCLUDED.seconds)),
			seconds = LEAST(${REMEMBERED}::float8, p.seconds + EXCLUDED.seconds)
		RETURNING words, seconds`;
	return paceOf(p.words, p.seconds);
}

export async function forgetPace(userId: string) {
	await db.readPace.deleteMany({ where: { userId } });
}
