import { COLOURS, NAME } from '#lib/brand.js';
import { SHAPES, type Look, type Shape } from '#lib/journal.js';
import { ring, shaky } from '#lib/roadmap.js';
import { widthOf, wrap, writable, write } from './letters.js';

// A page of the journal as a picture to post: what someone wrote, by hand, as large as it
// fits, a photo if there is one, and under it the road with how far they are.

export type Card = {
	shape: Shape;
	look: Look;
	text: string;
	/** the words are somebody's advice, or a name for what's under it */
	quote: boolean;
	road: string;
	stop: string;
	place: number;
	places: number;
	/** a data address of a square picture */
	photo: string | null;
};

const { ink, pencil, paper, road } = COLOURS;
const COLORS: Record<
	Look,
	{ back: string; words: string; quiet: string; mark: string; flag: string }
> = {
	paper: { back: paper, words: ink, quiet: '#64708a', mark: pencil, flag: road },
	night: { back: ink, words: paper, quiet: '#a3b1cc', mark: road, flag: road },
	sun: { back: road, words: ink, quiet: '#5a4a12', mark: ink, flag: paper }
};
const SIZES = [104, 92, 80, 70, 62, 54, 48, 42, 37, 33, 29];
const LINE = 1.28;

/** As large as it can be in that much room; at the smallest, what doesn't fit is left off. */
function fit(text: string, room: number, high: number, largest: number) {
	const hand = (size: number) => ({ size, bold: size >= 54 });
	const longest = text.split(' ').reduce((a, b) => (b.length > a.length ? b : a), '');
	const most = (size: number) => Math.max(1, Math.floor(high / (size * LINE)));
	const sizes = SIZES.filter((size) => size <= largest);
	// measuring is slow: halve the sizes instead of trying each
	let best: { size: number; bold: boolean; lines: string[] } | null = null;
	for (let [from, to] = [0, sizes.length - 1]; from <= to;) {
		const at = (from + to) >> 1;
		const as = hand(sizes[at]);
		// one line more than fits, to see whether it does
		const lines = widthOf(longest, as) <= room ? wrap(text, room, most(as.size) + 1, as) : null;
		if (lines && lines.length <= most(as.size)) {
			best = { ...as, lines };
			to = at - 1;
		} else from = at + 1;
	}
	const least = hand(SIZES[SIZES.length - 1]);
	if (best) return best;
	const lines = wrap(text, room, most(least.size), least);
	// end after a word, not in one
	const end = lines.length - 1;
	if (lines[end]?.includes(' ')) lines[end] = lines[end].replace(/[\s,;:]+[^\s]*…$/, '…');
	return { ...least, lines };
}

export function drawCard(c: Card): string {
	const { w: W, h: H } = SHAPES[c.shape];
	const col = COLORS[c.look];
	const wide = c.shape === 'wide';
	const edge = wide ? 70 : 90;
	// apps put their own buttons over the top and bottom of a story
	const [above, below] = c.shape === 'story' ? [250, 330] : [edge, edge];
	const out: string[] = [];
	const say = (text: string, w: Parameters<typeof write>[1]) => out.push(write(text, w));
	const oneLine = (text: string, room: number, size: number, bold = false) =>
		wrap(writable(text), room, 1, { size, bold })[0] ?? '';

	// ---- at the top: which road
	const small = wide ? 30 : 38;
	const name = oneLine(c.road, W - edge * 2, small);
	if (name) say(name, { x: edge, y: above + small * 0.8, size: small, color: col.mark });
	let top = above + small + (wide ? 26 : 44);

	// ---- at the bottom: the road so far, and the stop
	const foot = H - below;
	const line = foot - (wide ? 66 : 92);
	const bottom = line - (wide ? 40 : 64);
	const n = Math.max(1, Math.min(8, c.places));
	const from = edge + 14;
	const to = W - edge - 40;
	const xOf = (i: number) => from + ((to - from) * i) / n;
	const yOf = (i: number) => line + shaky(i + 21) * (wide ? 7 : 11);
	const reached =
		c.place >= c.places ? n : Math.max(1, Math.min(n - 1, Math.round((c.place / c.places) * n)));
	for (let i = 0; i < n; i++) {
		const [x, y, x2, y2] = [xOf(i), yOf(i), xOf(i + 1), yOf(i + 1)];
		const mid = (x + x2) / 2;
		const done = i < reached - 1 || reached === n;
		out.push(
			`<path d="M${x} ${y}C${mid} ${y} ${mid} ${y2} ${x2} ${y2}" stroke="${done ? col.words : col.quiet}" stroke-width="${done ? 5 : 3.5}"${done ? '' : ' stroke-dasharray="9 12"'} />`
		);
	}
	const r = wide ? 13 : 17;
	for (let i = 0; i < n; i++) {
		const done = i < reached;
		const last = i === reached - 1;
		out.push(
			`<g transform="translate(${xOf(i)} ${yOf(i)})"><path d="${ring(i * 7 + 3, last ? r + 5 : r)}" fill="${last ? col.mark : col.back}" stroke="${done ? (last ? col.mark : col.words) : col.quiet}" stroke-width="${done ? 4.5 : 3}" />${done ? `<path d="M${-r * 0.42} 1L${-r * 0.08} ${r * 0.38}L${r * 0.5} ${-r * 0.42}" stroke="${last ? col.back : col.words}" stroke-width="4" stroke-linejoin="round" />` : ''}</g>`
		);
	}
	const size = wide ? 0.95 : 1.25;
	out.push(
		`<g transform="translate(${xOf(n) - 10 * size} ${yOf(n) - 47 * size}) scale(${size})" stroke="${col.words}" stroke-width="2.6" stroke-linejoin="round"><path d="M10.5 47C10 33 9.6 18 10.4 4" /><path d="M10.6 5.5C17 2.5 22 9 28 7.4C32 6.4 35 5.6 38.5 6.6C36 10.5 34.6 13 34.8 15.4C35 18.4 37 20.6 38.8 23.4C33 24.6 29 22.6 24 24.2C19 25.8 15 23.4 10.3 25" fill="${col.flag}" /></g>`
	);
	const tail = wide ? 27 : 33;
	const brand = { size: tail, bold: true };
	const own = widthOf(NAME, brand);
	say(NAME, { ...brand, x: W - edge, y: foot, color: col.words, from: 'end' });
	const where = `Stop ${c.place} of ${c.places}`;
	const stop = writable(c.stop);
	const under = oneLine(
		stop && stop !== writable(c.text) ? `${where}: ${stop}` : where,
		W - edge * 2 - own - 40,
		tail
	);
	say(under, { x: edge, y: foot, size: tail, color: col.quiet });

	// ---- between them: the photo, and the words
	let room = W - edge * 2;
	const words = writable(c.text);
	if (c.photo) {
		const side = wide
			? bottom - edge - 50
			: Math.min(room * 0.74, (bottom - top) * (words ? 0.54 : 0.9));
		const rim = wide ? 14 : 20;
		const cx = wide ? W - edge - side / 2 - 8 : W / 2;
		// beside the name of the road there's room up to the top; its lower corner stays off the flag
		const cy = (wide ? edge - 14 : top) + side / 2 + rim;
		out.push(
			`<g transform="translate(${cx} ${cy}) rotate(${wide ? 2.5 : -2.2})"><rect x="${-side / 2 - rim}" y="${-side / 2 - rim}" width="${side + rim * 2}" height="${side + rim * 2}" fill="#0f172a" fill-opacity="0.16" transform="translate(5 9)" /><rect x="${-side / 2 - rim}" y="${-side / 2 - rim}" width="${side + rim * 2}" height="${side + rim * 2}" fill="#fff" /><image x="${-side / 2}" y="${-side / 2}" width="${side}" height="${side}" href="${c.photo}" /></g>`
		);
		if (wide) room -= side + rim * 2 + 40;
		else top += side + rim * 2 + 44;
	}
	if (words) {
		const mark = c.quote && !c.photo;
		const start = top + (mark ? (wide ? 70 : 110) : 0);
		const t = fit(words, room, bottom - start, c.photo ? 70 : wide ? 80 : 104);
		const high = t.lines.length * t.size * LINE;
		// a little above the middle of what's left
		const y = start + Math.max(0, (bottom - start - high) * 0.42);
		if (mark)
			say('“', {
				x: edge - 6,
				y: y + (wide ? 52 : 80),
				size: wide ? 150 : 220,
				bold: true,
				color: col.mark
			});
		t.lines.forEach((l, i) =>
			say(l, {
				size: t.size,
				bold: t.bold,
				x: edge,
				y: y + t.size * (0.95 + i * LINE),
				color: col.words
			})
		);
	}
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" fill="none" stroke-linecap="round"><rect width="${W}" height="${H}" fill="${col.back}" />${out.join('')}</svg>`;
}
