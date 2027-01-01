// A small Markdown reader for notes: headings, lists, checklists, quotes, code blocks,
// tables, dividers, **bold**, *italic*, ~~struck~~, `code` and links. It returns a tree
// that Markdown.svelte renders as elements, never as raw HTML.
import { videoOf } from './video.js';

/** w and h: how large it was shown on the page it was copied from */
export type Picture = { src: string; alt: string; w?: number; h?: number };

export const writePicture = ({ alt, src, w, h }: Picture) =>
	`![${alt}](${src}${w && h ? ` "${w}x${h}"` : ''})`;
/** That size as a style, no higher than `most`; smaller where there's less room, never stretched. */
export const pictureStyle = ({ w, h }: { w?: number; h?: number }, most = Infinity) =>
	w && h
		? `width:${Math.min(w, Math.round((most * w) / h))}px;height:auto;max-height:none;aspect-ratio:${w}/${h};object-fit:cover`
		: undefined;

export type Inline =
	| { t: 'text'; v: string }
	| { t: 'code'; v: string }
	| { t: 'b' | 'i' | 's'; c: Inline[] }
	| { t: 'link'; href: string; c: Inline[] }
	| ({ t: 'img' } & Picture)
	| { t: 'tag'; v: string };

/** A link to a PDF of our own files is shown as one: its name, or null. */
export function pdfName(href: string, label: string): string | null {
	return /^\/files\/[0-9a-f-]{36}$/.test(href) && /\.pdf$/i.test(label.trim())
		? label.trim()
		: null;
}
/** What it says, without how it looks. */
export const plain = (nodes: Inline[]): string =>
	nodes.map((n) => ('c' in n ? plain(n.c) : 'v' in n ? n.v : '')).join('');
export const pdfOf = (n: Inline) => (n.t === 'link' ? pdfName(n.href, plain(n.c)) : null);
/**
 * A link to a video gets a card when it's alone on its line, or when a bare address begins or
 * ends it. In the middle of a sentence it stays a link. Its name, '' without one; or null.
 */
export function videoCard(nodes: Inline[], i: number): string | null {
	const n = nodes[i];
	if (n?.t !== 'link' || !videoOf(n.href)) return null;
	const words = (some: Inline[]) => some.some((s) => s.t !== 'text' || !!s.v.trim());
	const before = words(nodes.slice(0, i));
	const after = words(nodes.slice(i + 1));
	const name = plain(n.c).trim();
	const bare = name === n.href || /^https?:\/\/\S+$/.test(name);
	if (before && after) return null;
	return bare ? '' : before || after ? null : name;
}

export type Align = 'left' | 'center' | 'right' | null;
export type Block =
	| { t: 'h'; level: 1 | 2 | 3; c: Inline[] }
	| { t: 'p'; lines: Inline[][] }
	/** levels: how deep each item is, for lists in lists */
	| { t: 'ul'; items: Inline[][]; levels: number[] }
	| { t: 'ol'; start: number; items: Inline[][]; level: number }
	| { t: 'quote'; lines: Inline[][] }
	| { t: 'code'; lang: string; v: string }
	| { t: 'table'; align: Align[]; head: Inline[][]; rows: Inline[][][] }
	| { t: 'hr' };

// an address may have one pair of brackets in it: …/wiki/Tree_(data_structure)
const URL = String.raw`(?:[^\s()<>"]|\([^\s()]*\))+`;
// images only from our own /files/ (uploaded by the user), others become links;
// links to http(s), /files/ or a heading of the same text (#lists)
// (__init__ is a name in Python, not a bold "init")
const INLINE = new RegExp(
	[
		String.raw`\\(?<esc>[\\\x60*_{}[\]()#+\-.!|~>])`,
		String.raw`!\[(?<alt>[^\]\n]*)\]\((?<src>\/files\/[0-9a-f-]{36})(?:\s+"(?<w>[1-9]\d{0,4})x(?<h>[1-9]\d{0,4})")?\)`,
		String.raw`!\[(?<far>[^\]\n]*)\]\((?<farSrc>https?:\/\/${URL})(?:\s+"[^"\n]*")?\)`,
		'(?<code>`` ?[^\\n]+? ?``(?!`)|`[^`\\n]+`)',
		String.raw`\[(?<label>(?:[^[\]\n]|\[[^\]\n]*\])+)\]\((?<href>(?:https?:\/\/|\/files\/)${URL}|#[^\s()<>"]+)(?:\s+"[^"\n]*")?\)`,
		String.raw`<(?<auto>https?:\/\/[^\s<>]+)>`,
		String.raw`\*\*\*(?<both>[^*\n]+)\*\*\*`,
		String.raw`\*\*(?<bold>(?=\S)(?:[^*\n]|\*(?!\*))+)\*\*`,
		String.raw`(?<!\w)__(?!\w+__)(?<bold2>[^_\s](?:[^_\n]|_(?!_))*)__(?!\w)`,
		String.raw`~~(?<struck>[^~\n]+)~~`,
		String.raw`(?<![\w*])\*(?<star>[^*\s][^*\n]*?)\*(?![\w*])`,
		String.raw`(?<!\w)_(?<under>[^_\s][^_\n]*?)_(?!\w)`,
		String.raw`(?<url>https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])`,
		String.raw`(?<![\w+])\+(?<tag>[a-z][a-z0-9-]{0,39})(?![\w+])`
	].join('|'),
	'gi'
);

/** literal: \* stays \*, for the editor, which saves what it shows */
export function parseInline(text: string, literal = false): Inline[] {
	const out: Inline[] = [];
	const say = (v: string) => {
		const last = out.at(-1);
		if (last?.t === 'text') last.v += v;
		else if (v) out.push({ t: 'text', v });
	};
	let last = 0;
	for (const m of text.matchAll(INLINE)) {
		if (m.index > last) say(text.slice(last, m.index));
		last = m.index + m[0].length;
		const g = m.groups as Record<string, string | undefined>;
		if (g.esc) say(literal ? m[0] : g.esc);
		else if (g.src)
			out.push({
				t: 'img',
				src: g.src,
				alt: g.alt ?? '',
				...(g.w && { w: Number(g.w), h: Number(g.h) })
			});
		else if (g.farSrc)
			out.push({ t: 'link', href: g.farSrc, c: [{ t: 'text', v: g.far || g.farSrc }] });
		else if (g.code) out.push({ t: 'code', v: g.code.replace(/^`` ?| ?``$|^`|`$/g, '') });
		else if (g.href) out.push({ t: 'link', href: g.href, c: parseInline(g.label ?? '', literal) });
		else if (g.both) out.push({ t: 'b', c: [{ t: 'i', c: parseInline(g.both, literal) }] });
		else if (g.bold ?? g.bold2)
			out.push({ t: 'b', c: parseInline(g.bold ?? g.bold2 ?? '', literal) });
		else if (g.struck) out.push({ t: 's', c: parseInline(g.struck, literal) });
		else if (g.star ?? g.under)
			out.push({ t: 'i', c: parseInline(g.star ?? g.under ?? '', literal) });
		else if (g.auto ?? g.url) {
			const url = g.auto ?? g.url ?? '';
			out.push({ t: 'link', href: url, c: [{ t: 'text', v: url }] });
		} else if (g.tag) out.push({ t: 'tag', v: g.tag.toLowerCase() });
	}
	if (last < text.length) say(text.slice(last));
	return out;
}

// ---- code blocks: ``` or ~~~, closed by the same, so a longer one can hold a shorter one

export type Fence = { mark: string; lang: string; indent: number };
export function fenceStart(line: string): Fence | null {
	const m = /^(\s*)(`{3,}|~{3,})\s*([\w+#.-]*)[^`]*$/.exec(line);
	return m && { mark: m[2], lang: m[3], indent: m[1].length };
}
export const fenceEnds = (line: string, { mark }: Fence) => {
	const s = line.trim();
	return s.length >= mark.length && s === mark[0].repeat(s.length);
};
/** Its lines, without what the whole block was indented by, and where it ended. */
export function readFence(lines: string[], at: number, fence: Fence) {
	const body: string[] = [];
	let i = at + 1;
	for (; i < lines.length && !fenceEnds(lines[i], fence); i++) {
		const own = /^[ \t]*/.exec(lines[i])![0].length;
		body.push(lines[i].slice(Math.min(own, fence.indent)));
	}
	return { code: body.join('\n'), end: i };
}

// ---- tables

const RULE = /^\s*\|?\s*:?-+:?\s*(?:\|\s*:?-+:?\s*)*\|?\s*$/;
/** Splits at each | that isn't escaped or inside `code`. */
function cells(line: string): string[] {
	const parts = line.trim().match(/(?:\\.|`[^`]*`|[^|\\]|\\$)+|\|/g) ?? [];
	const out = [''];
	for (const p of parts)
		if (p === '|') out.push('');
		else out[out.length - 1] += p;
	if (!out[0].trim()) out.shift();
	if (out.length && !out.at(-1)!.trim()) out.pop();
	return out.map((c) => c.trim().replaceAll('\\|', '|'));
}
/** Does a table start here: a row with | in it, and a line of dashes under it? */
export const isTable = (line: string, under: string | undefined) =>
	line.includes('|') &&
	!!under?.includes('-') &&
	under.includes('|') &&
	RULE.test(under) &&
	cells(line).length === cells(under).length;

/** The table that starts at this line, its cells still as text, and where it ends. */
export function readTable(lines: string[], at: number) {
	const align = cells(lines[at + 1]).map((c): Align =>
		c.endsWith(':') ? (c.startsWith(':') ? 'center' : 'right') : c.startsWith(':') ? 'left' : null
	);
	const head = cells(lines[at]);
	const rows: string[][] = [];
	let i = at + 2;
	for (; i < lines.length && lines[i].includes('|'); i++) {
		const row = cells(lines[i]);
		rows.push(head.map((_, c) => row[c] ?? ''));
	}
	return { align, head, rows, end: i - 1 };
}

const ROW = /^\s*\|.*\S/;
const ROW_END = /\|\s*$/;
const STARTS_BLOCK = /^\s*(?:[|>#]|[-*•+]\s|\d+[.)]\s|`{3}|~{3})/;
/**
 * The lines of a text. Copied out of a terminal, long ones come cut at its width, some in
 * the middle of a word. A table row without its end gives that away; then they are put
 * together again.
 */
export function linesOf(text: string): string[] {
	const lines = text.replace(/\r\n?/g, '\n').split('\n');
	const cut = new Set<number>(); // these go on in the next line
	let fence: Fence | null = null;
	let table = false;
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		if (fence) {
			if (fenceEnds(line, fence)) fence = null;
			continue;
		}
		fence = fenceStart(line);
		if (!fence && isTable(line, lines[i + 1])) {
			table = true;
			i++;
			continue;
		}
		table &&= !fence && ROW.test(line);
		if (!table || ROW_END.test(line)) continue;
		let end = i + 1;
		const goesOn = () => !!lines[end]?.trim() && !ROW.test(lines[end]);
		while (goesOn() && !ROW_END.test(lines[end])) end++;
		if (!goesOn()) continue; // a row may also just leave out its last |
		for (; i < end; i++) cut.add(i);
	}
	if (!cut.size) return lines;

	const width = Math.max(...lines.map((l) => l.length));
	const atWidth = [...cut].some((i) => lines[i].length >= width - 1);
	const out: string[] = [];
	let glue: string | null = null;
	lines.forEach((line, i) => {
		if (glue === null) out.push(line);
		else out[out.length - 1] += glue + line;
		const next = lines[i + 1] ?? '';
		const full = atWidth && line.length === width && !!next.trim() && !STARTS_BLOCK.test(next);
		// shorter than the rest: a space at the end was lost
		glue = cut.has(i) || full ? (line.length < width ? ' ' : '') : null;
	});
	return out;
}

// a checklist line may come without its dash: that's how the editor writes to-dos
const UL = /^\s*(?:[-*•+]\s+|(?=\[[ xX]\]\s))(.*)$/;
const OL = /^\s*(\d+)[.)]\s+(.*)$/;
const QUOTE = /^\s*>\s?(.*)$/;
const HEAD = /^(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/;
const HR = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
/** Two spaces (or a tab) are one level; more than three can't be told apart on a phone. */
const depth = (line: string) =>
	Math.min(3, Math.floor(/^[ \t]*/.exec(line)![0].replaceAll('\t', '  ').length / 2));

export function parseMarkdown(text: string): Block[] {
	const lines = linesOf(text);
	const blocks: Block[] = [];
	const lastBlock = () => blocks.at(-1);
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		const fence = fenceStart(line);
		if (fence) {
			const { code, end } = readFence(lines, i, fence);
			blocks.push({ t: 'code', lang: fence.lang, v: code });
			i = end;
			continue;
		}
		if (isTable(line, lines[i + 1])) {
			const { align, head, rows, end } = readTable(lines, i);
			const inline = (row: string[]) => row.map((c) => parseInline(c));
			blocks.push({ t: 'table', align, head: inline(head), rows: rows.map(inline) });
			i = end;
			continue;
		}
		if (!line.trim()) {
			blocks.push({ t: 'p', lines: [] }); // a break; empty paragraphs are dropped below
			continue;
		}
		let m: RegExpExecArray | null;
		const prev = lastBlock();
		if ((m = HEAD.exec(line))) {
			blocks.push({ t: 'h', level: Math.min(3, m[1].length) as 1 | 2 | 3, c: parseInline(m[2]) });
		} else if (HR.test(line)) {
			blocks.push({ t: 'hr' });
		} else if ((m = UL.exec(line))) {
			const level = depth(line);
			if (prev?.t === 'ul') {
				prev.items.push(parseInline(m[1]));
				prev.levels.push(level);
			} else blocks.push({ t: 'ul', items: [parseInline(m[1])], levels: [level] });
		} else if ((m = OL.exec(line))) {
			const level = depth(line);
			if (prev?.t === 'ol' && prev.level === level) prev.items.push(parseInline(m[2]));
			else blocks.push({ t: 'ol', start: Number(m[1]), items: [parseInline(m[2])], level });
		} else if ((m = QUOTE.exec(line))) {
			if (prev?.t === 'quote') prev.lines.push(parseInline(m[1]));
			else blocks.push({ t: 'quote', lines: [parseInline(m[1])] });
		} else if (prev?.t === 'p' && prev.lines.length) {
			prev.lines.push(parseInline(line));
		} else {
			blocks.push({ t: 'p', lines: [parseInline(line)] });
		}
	}
	return blocks.filter((b) => b.t !== 'p' || b.lines.length);
}

/** True when the text is one plain line (rendered inline, without block spacing). */
export const isSimple = (blocks: Block[]) =>
	blocks.length === 1 && blocks[0].t === 'p' && blocks[0].lines.length === 1;

/** Text somebody pasted: is it written in Markdown? One such line is enough. */
export function looksLikeMarkdown(text: string): boolean {
	const lines = text.replace(/\r\n?/g, '\n').split('\n');
	return (
		lines.some(
			(l, i) =>
				/^#{1,6}\s+\S/.test(l) ||
				/^\s*(?:`{3,}|~{3,})/.test(l) ||
				/^\s*[-*+]\s+\S/.test(l) ||
				/^\s*>\s/.test(l) ||
				isTable(l, lines[i + 1])
		) ||
		lines.filter((l) => /^\s*\d+[.)]\s+\S/.test(l)).length > 1 ||
		/\*\*[^*\s][^*\n]*\*\*|`[^`\n]+`|\[[^\]\n]+\]\(https?:/.test(text)
	);
}
