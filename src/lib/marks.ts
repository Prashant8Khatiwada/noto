// Highlights and bookmarks in what is read. A mark keeps the words it stands on, so it's found
// again when the text around it was changed.
import { z } from 'zod';

export const MARKERS = {
	yellow: 'Yellow',
	green: 'Green',
	blue: 'Blue',
	pink: 'Pink'
} as const;
export type Marker = keyof typeof MARKERS;
export const markers = Object.keys(MARKERS) as Marker[];

/** What the marks are on: a note, a line of a road, or a text known by how it begins. */
export const docKey = z
	.string()
	.regex(/^((note|node):[\da-f]{8}(-[\da-f]{4}){3}-[\da-f]{12}|(text|site):[a-z\d]{1,20})$/);
export const markSchema = z.object({
	id: z.uuid(),
	doc: docKey,
	title: z.string().trim().max(300),
	kind: z.enum(['HIGHLIGHT', 'BOOKMARK']),
	/** where it was, counted in letters */
	start: z.number().int().min(0).max(10_000_000),
	quote: z.string().min(1).max(5000),
	/** what stands right before it, to tell the same words apart */
	before: z.string().max(40),
	color: z.enum(['', ...markers]),
	/** what someone wrote about it */
	note: z.string().trim().max(2000).default('')
});
export type Mark = Omit<z.infer<typeof markSchema>, 'doc' | 'title'>;

/** Where someone stopped: a part of the text by how it begins, and how far into it. */
export const placeSchema = z.object({
	start: z.number().int().min(0).max(10_000_000),
	quote: z.string().min(1).max(200),
	into: z.number().min(0).max(1)
});
export type StoppedAt = z.infer<typeof placeSchema>;

export const finishSchema = z.object({ doc: docKey, title: z.string().trim().max(300) });
export const timeSchema = z.object({
	doc: docKey,
	title: z.string().trim().max(300),
	seconds: z.number().int().min(1).max(900)
});

/** A short name for a text (cyrb53). */
export function hashed(s: string): string {
	let a = 0xdeadbeef;
	let b = 0x41c6ce57;
	for (let i = 0; i < s.length; i++) {
		const c = s.charCodeAt(i);
		a = Math.imul(a ^ c, 2654435761);
		b = Math.imul(b ^ c, 1597334677);
	}
	a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
	b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
	return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
}

export const BEFORE = 32;
/** Where a mark is now: the same words, nearest to where they were; null when they're gone. */
export function locate(
	text: string,
	mark: Pick<Mark, 'start' | 'quote' | 'before'>
): { start: number; end: number } | null {
	const { quote, before, start } = mark;
	const at = (i: number) => ({ start: i, end: i + quote.length });
	const fits = (i: number) => text.slice(Math.max(0, i - before.length), i) === before;
	if (text.startsWith(quote, start) && fits(start)) return at(start);
	let best = -1;
	let score = -Infinity;
	for (let i = text.indexOf(quote); i >= 0; i = text.indexOf(quote, i + 1)) {
		// after the same words it is the one, wherever it moved to
		const s = (fits(i) ? 1e9 : 0) - Math.abs(i - start);
		if (s > score) [best, score] = [i, s];
	}
	return best < 0 ? null : at(best);
}

/** A text was read to its end: in how many seconds (0 = not counted), and when. */
export type Finished = { seconds: number; at: string };
