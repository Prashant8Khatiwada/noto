// How long the texts of a list are, for the minutes beside them. Counting needs all of a text,
// and a list may hold a hundred: each is fetched and counted once, and known by its hash after that.
import { createHash } from 'node:crypto';
import { readingWords } from '#lib/docs.js';
import { db } from '#lib/server/db/client.js';

const MOST = 5000;
const known = new Map<string, number>();

/** The same as md5(body) in the database. */
const hashOf = (text: string) => createHash('md5').update(text).digest('hex');

/** Notes by id, each with md5(body); answers with the words each one counts for. */
export async function lengthsOf(rows: { id: string; hash: string }[]) {
	const lengths = new Map(rows.map((r) => [r.id, known.get(r.hash)]));
	const missing = rows.filter((r) => lengths.get(r.id) === undefined).map((r) => r.id);
	if (missing.length) {
		const notes = await db.item.findMany({
			where: { id: { in: missing } },
			select: { id: true, body: true }
		});
		if (known.size > MOST) known.clear();
		for (const { id, body } of notes) {
			const words = readingWords(body);
			known.set(hashOf(body), words);
			lengths.set(id, words);
		}
	}
	return (id: string) => lengths.get(id) ?? 0;
}
