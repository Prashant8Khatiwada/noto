// Long texts: documentation pasted on a stop or in a note. Lists and cards show how they
// begin; the reader shows all of it, with its contents beside it.
import {
	fenceEnds,
	fenceStart,
	parseInline,
	parseMarkdown,
	type Block,
	type Fence,
	type Inline,
	type Picture
} from './markdown.js';
import { USUAL_PACE } from './pace.js';

/** The longest text one page or note holds: about 300 printed pages. */
export const MAX_DOC = 500_000;
export const TOO_LONG = `One note holds up to ${MAX_DOC.toLocaleString('en')} characters. Split this into two.`;

/** Longer than this, a text is not shown whole among other things. */
export const LONG = 1800;
const START = 900;

export const isLong = (text: string) => text.length > LONG || text.split('\n').length > 45;

/** How a long text begins: whole lines, up to an empty one, with a code block closed again. */
export function beginning(text: string): string {
	const out: string[] = [];
	let fence: Fence | null = null;
	let size = 0;
	for (const line of text.split('\n')) {
		if (size > START && !fence && !line.trim()) break;
		if (size > START * 1.6 || out.length > 30) break;
		if (fence) {
			if (fenceEnds(line, fence)) fence = null;
		} else fence = fenceStart(line);
		// a paragraph on one endless line is cut at a word
		const room = START * 2 - size;
		out.push(line.length > room ? `${line.slice(0, room).replace(/\s+\S*$/, '')}…` : line);
		size += line.length + 1;
	}
	if (fence) out.push(fence.mark);
	return out.join('\n').trim();
}

/** Bars of a table, dashes and other signs aren't words. */
export const countWords = (text: string) =>
	text.split(/\s+/).reduce((n, w) => n + Number(/[\p{L}\p{N}]/u.test(w)), 0);
export const minutesFor = (words: number, wpm: number) => Math.max(1, Math.round(words / wpm));

const words = (nodes: Inline[]): string =>
	nodes.map((n) => ('c' in n ? words(n.c) : n.t === 'img' ? n.alt : n.v)).join('');

// ---- how long a text takes: code is read slower than sentences, and a picture is looked at.
// Everything counts as so many words of plain text, so one pace per reader fits all of it.

/** A word of code or of a table counts as so many. */
const CODE = 2;
const TABLE = 1.5;
/** The first picture takes so many seconds at the usual pace, each one after it one less. */
const FIRST_PICTURE = 12;
const LATER_PICTURE = 3;
/** In pixels: smaller ones are signs in a line, nobody stops at them. */
const SIGN = 100 * 100;

const picturesIn = (nodes: Inline[]): Picture[] =>
	nodes.flatMap((n) => (n.t === 'img' ? [n] : 'c' in n ? picturesIn(n.c) : []));
const wordsIn = (nodes: Inline[]): string =>
	nodes.map((n) => ('c' in n ? wordsIn(n.c) : n.t === 'img' ? ' ' : n.v)).join('');
function linesIn(b: Block): Inline[][] {
	if (b.t === 'h') return [b.c];
	if (b.t === 'p' || b.t === 'quote') return b.lines;
	if (b.t === 'ul' || b.t === 'ol') return b.items;
	if (b.t === 'table') return [...b.head, ...b.rows.flat()];
	return [];
}
/** What each block of a text counts for, in words; the blocks are those the reader shows. */
export function weigh(text: string): number[] {
	let pictures = 0;
	return parseMarkdown(text).map((b) => {
		if (b.t === 'code') return countWords(b.v) * CODE;
		let sum = 0;
		for (const line of linesIn(b)) {
			sum += countWords(wordsIn(line)) * (b.t === 'table' ? TABLE : 1);
			for (const { w, h } of picturesIn(line)) {
				if (w && h && w * h < SIGN) continue;
				sum += (Math.max(LATER_PICTURE, FIRST_PICTURE - pictures++) * USUAL_PACE) / 60;
			}
		}
		return sum;
	});
}
export const sumOf = (weights: number[]) => Math.round(weights.reduce((n, w) => n + w, 0));
/** The words a text counts for, without the contents its author wrote: the reader leaves them out. */
export const readingWords = (text: string) => sumOf(weigh(withoutContents(text)));

/** The headings of a text; `at` is the block, which is also its id in the reader. */
export type Heading = { at: number; level: number; title: string };
export function contentsOf(text: string): Heading[] {
	return parseMarkdown(text).flatMap((b, at) =>
		b.t === 'h' ? [{ at, level: b.level, title: words(b.c) }] : []
	);
}

/** With fewer headings than this, there's nothing to list. */
const ENOUGH = 3;

/**
 * The contents we show for a text. Many write their headings as a line in bold: where there
 * are no real ones to speak of, those count.
 */
export function outlineOf(text: string): Heading[] {
	const headings = contentsOf(text);
	if (headings.length >= ENOUGH) return headings;
	const all = parseMarkdown(text).flatMap((b, at): Heading[] => {
		if (b.t === 'h') return [{ at, level: b.level, title: words(b.c) }];
		if (b.t !== 'p' || b.lines.length !== 1) return [];
		const [only, ...more] = b.lines[0];
		const title = only?.t === 'b' && !more.length ? words(only.c).replace(/:$/, '').trim() : '';
		return title && title.length <= 80 ? [{ at, level: 4, title }] : [];
	});
	return all.length >= ENOUGH ? all : [];
}

const LISTED = /^\s*(?:[-*•+]|\d+(?:\.\d+)*[.)]?)\s+(.*)$/;
const CALLED =
	/^(?:#{1,6}\s+)?[*_]*(?:table of contents|contents|toc|on this page|in this (?:article|page|guide))[*_]*:?[*_]*\s*#*$/i;

/**
 * A text without the contents its author wrote, where we show our own: a list whose lines are
 * nearly all names of its headings. What is saved stays as it is.
 */
export function withoutContents(text: string): string {
	const headings = contentsOf(text);
	if (headings.length < ENOUGH) return text;
	const find = placesOf(text);
	const plain = (s: string) => slugOf(s.replace(/^\s*\d+(?:\.\d+)*[.)]?\s+/, ''));
	const names = new Set(headings.map((h) => plain(h.title)));
	const leads = (item: string) => {
		const [only, ...more] = parseInline(item.trim());
		if (only?.t === 'link' && !more.length && find(only.href) !== undefined) return true;
		const name = plain(item);
		return !!name && names.has(name);
	};

	const lines = text.split('\n');
	const drop = new Set<number>();
	let fence: Fence | null = null;
	for (let i = 0; i < lines.length; i++) {
		if (fence) {
			if (fenceEnds(lines[i], fence)) fence = null;
			continue;
		}
		if ((fence = fenceStart(lines[i]))) continue;
		if (!LISTED.test(lines[i])) continue;
		const from = i;
		const items: string[] = [];
		let last = i;
		for (; i < lines.length && (!lines[i].trim() || LISTED.test(lines[i])); i++) {
			const m = LISTED.exec(lines[i]);
			if (!m) continue;
			items.push(m[1]);
			last = i;
		}
		i = last;
		if (items.length < ENOUGH || items.filter(leads).length < items.length * 0.8) continue;
		for (let n = from; n <= last; n++) drop.add(n);
		// and what it was called, unless there's more under that
		let above = from - 1;
		while (above >= 0 && !lines[above].trim()) above--;
		const next = lines.slice(last + 1).find((l) => l.trim());
		if (above >= 0 && CALLED.test(lines[above].trim()))
			if (!lines[above].startsWith('#') || !next || /^#{1,6}\s/.test(next)) drop.add(above);
	}
	return drop.size
		? lines
				.filter((_, n) => !drop.has(n))
				.join('\n')
				.trim()
		: text;
}

/** What a heading is called in a link to it, the way GitHub does: "The `for` loop" is the-for-loop. */
export const slugOf = (heading: string) =>
	words(parseInline(heading))
		.trim()
		.toLowerCase()
		.replace(/[^\p{L}\p{M}\p{N}\s_-]/gu, '')
		.replace(/\s/g, '-');

/** Names them one after the other: a second "Example" is example-1. */
export function slugger() {
	const seen = new Map<string, number>();
	return (heading: string) => {
		const slug = slugOf(heading);
		const n = seen.get(slug) ?? 0;
		seen.set(slug, n + 1);
		return n ? `${slug}-${n}` : slug;
	};
}

/** Where the links inside a text lead: from what a heading is called to its block. */
export function placesOf(text: string): (href: string) => number | undefined {
	const name = slugger();
	const places = new Map<string, number>();
	for (const c of contentsOf(text)) places.set(name(c.title), c.at);
	return (href) => {
		let to = href.replace(/^#/, '');
		try {
			to = decodeURIComponent(to);
		} catch {
			// a loose % in it: as it is
		}
		return places.get(to.toLowerCase()) ?? places.get(slugOf(to));
	};
}

/**
 * Documentation or an article, rather than a list of things to do: code in it, or mostly
 * whole sentences, under headings.
 */
export function looksLikeDocument(text: string): boolean {
	if (text.length < 600) return false;
	const lines = text.split('\n').filter((l) => l.trim());
	const headings = lines.filter((l) => /^#{1,6}\s+\S/.test(l)).length;
	if (!headings) return false;
	const code = lines.some((l) => /^\s*(?:`{3,}|~{3,})/.test(l));
	const prose = lines.filter((l) => l.length > 100 && !/^\s*(?:[-*+•]|\d+[.)]|#)/.test(l));
	return code || prose.reduce((n, l) => n + l.length, 0) > text.length * 0.4;
}

/** Something to read rather than a list: a document, or a long text of whole sentences. */
export function isReading(text: string): boolean {
	if (looksLikeDocument(text)) return true;
	if (text.length < 1500) return false;
	const prose = text
		.split('\n')
		.filter((l) => l.length > 100 && !/^\s*(?:[-*+•]|\d+[.)])\s/.test(l));
	return prose.reduce((n, l) => n + l.length, 0) > text.length * 0.6;
}

/** A pasted document as a title and what's under it. */
export function splitDocument(text: string): { title: string; text: string } {
	const [first, ...rest] = text.trim().split('\n');
	const m = /^#{1,6}\s+(.*?)(?:\s+#+)?\s*$/.exec(first);
	if (!m) return { title: '', text: text.trim() };
	return { title: m[1].replace(/[*_`]/g, '').slice(0, 200), text: rest.join('\n').trim() };
}
