// Long texts: documentation pasted on a stop or in a note. Lists and cards show how they
// begin; the reader shows all of it, with its contents beside it.
import {
	fenceEnds,
	fenceStart,
	parseInline,
	parseMarkdown,
	type Fence,
	type Inline
} from './markdown.js';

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

export const minutesToRead = (text: string) =>
	Math.max(1, Math.round((text.match(/\S+/g)?.length ?? 0) / 220));

const words = (nodes: Inline[]): string =>
	nodes.map((n) => ('c' in n ? words(n.c) : n.t === 'img' ? n.alt : n.v)).join('');

/** The headings of a text; `at` is the block, which is also its id in the reader. */
export function contentsOf(text: string): { at: number; level: number; title: string }[] {
	return parseMarkdown(text).flatMap((b, at) =>
		b.t === 'h' ? [{ at, level: b.level, title: words(b.c) }] : []
	);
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
