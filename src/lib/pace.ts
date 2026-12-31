// How fast someone reads, learned from their own reading: it says how long a text will take them.
import { z } from 'zod';

/** Words a minute, until something is known. */
export const USUAL_PACE = 220;
/** The usual pace counts as so many seconds of reading: a first page read oddly changes little. */
const DOUBT = 300;
/** Slower or faster than this between two looks isn't reading through: a break, or a skim. */
const SLOWEST = 40;
const FASTEST = 700;
/** Only the last hours of reading count, so that it follows someone who changes. */
export const REMEMBERED = 3 * 60 * 60;

export type Pace = { wpm: number; known: boolean };
export function paceOf(words = 0, seconds = 0): Pace {
	const wpm = ((words + (USUAL_PACE * DOUBT) / 60) / (seconds + DOUBT)) * 60;
	return { wpm: Math.round(wpm), known: seconds > 0 };
}

const plausible = (words: number, seconds: number) => {
	const wpm = (words / seconds) * 60;
	return wpm >= SLOWEST && wpm <= FASTEST;
};
export const paceSchema = z
	.object({ words: z.number().min(1).max(20_000), seconds: z.number().min(1).max(7200) })
	.refine((p) => plausible(p.words, p.seconds));
export type Read = z.infer<typeof paceSchema>;

/** Watches how the words go by at the top of the page, and says when a piece was really read. */
export class PaceMeter {
	#from: { words: number; seconds: number } | null = null;
	#last = 0;

	/** `words` are above the top of the page, `screen` of them on it, after `seconds` of reading. */
	step(words: number, screen: number, seconds: number): Read | null {
		const jumped = words - this.#last > screen * 1.1 + 20;
		this.#last = words;
		const from = this.#from;
		if (!from || jumped || words < from.words || seconds < from.seconds) {
			this.#from = { words, seconds };
			return null;
		}
		const read = { words: words - from.words, seconds: seconds - from.seconds };
		if (read.words < 150 || read.seconds < 20) return null;
		this.#from = { words, seconds };
		return plausible(read.words, read.seconds) ? read : null;
	}
}
