// A small Markdown reader for notes: headings, lists, quotes, code blocks,
// dividers, **bold**, *italic*, `code` and links. It returns a tree that
// Markdown.svelte renders as elements, never as raw HTML.

export type Inline =
	| { t: 'text'; v: string }
	| { t: 'code'; v: string }
	| { t: 'b' | 'i'; c: Inline[] }
	| { t: 'link'; href: string; c: Inline[] }
	| { t: 'img'; src: string; alt: string }
	| { t: 'tag'; v: string };

export type Block =
	| { t: 'h'; level: 1 | 2 | 3; c: Inline[] }
	| { t: 'p'; lines: Inline[][] }
	/** levels: how deep each item is, for lists in lists */
	| { t: 'ul'; items: Inline[][]; levels: number[] }
	| { t: 'ol'; start: number; items: Inline[][]; level: number }
	| { t: 'quote'; lines: Inline[][] }
	| { t: 'code'; lang: string; v: string }
	| { t: 'hr' };

// images only from our own /files/ (uploaded by the user); links to http(s) or /files/
const INLINE =
	/!\[([^\]\n]*)\]\((\/files\/[0-9a-f-]{36})\)|(`[^`\n]+`)|\[([^\]\n]+)\]\(((?:https?:\/\/|\/files\/)[^)\s]+)\)|(\*\*[^*\n]+\*\*)|(?<![\w*])\*([^*\s][^*\n]*?)\*(?![\w*])|(?<!\w)_([^_\s][^_\n]*?)_(?!\w)|(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])|(?<![\w+])\+([a-z][a-z0-9-]{0,39})(?![\w+])/gi;

export function parseInline(text: string): Inline[] {
	const out: Inline[] = [];
	let last = 0;
	for (const m of text.matchAll(INLINE)) {
		const at = m.index;
		if (at > last) out.push({ t: 'text', v: text.slice(last, at) });
		const [whole, imgAlt, imgSrc, code, linkText, linkHref, bold, star, under, url, tag] = m;
		if (imgSrc) out.push({ t: 'img', src: imgSrc, alt: imgAlt });
		else if (code) out.push({ t: 'code', v: code.slice(1, -1) });
		else if (linkText) out.push({ t: 'link', href: linkHref, c: parseInline(linkText) });
		else if (bold) out.push({ t: 'b', c: parseInline(bold.slice(2, -2)) });
		else if (star ?? under) out.push({ t: 'i', c: parseInline(star ?? under) });
		else if (url) out.push({ t: 'link', href: url, c: [{ t: 'text', v: url }] });
		else if (tag) out.push({ t: 'tag', v: tag.toLowerCase() });
		last = at + whole.length;
	}
	if (last < text.length) out.push({ t: 'text', v: text.slice(last) });
	return out;
}

const UL = /^\s*[-*•]\s+(.*)$/;
const OL = /^\s*(\d+)[.)]\s+(.*)$/;
const QUOTE = /^\s*>\s?(.*)$/;
const HEAD = /^(#{1,3})\s+(.*)$/;
const HR = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
/** Two spaces (or a tab) are one level; more than three can't be told apart on a phone. */
const depth = (line: string) =>
	Math.min(3, Math.floor(/^[ \t]*/.exec(line)![0].replaceAll('\t', '  ').length / 2));
const FENCE = /^\s*```\s*([\w+-]*)\s*$/;

export function parseMarkdown(text: string): Block[] {
	const lines = text.replace(/\r\n?/g, '\n').split('\n');
	const blocks: Block[] = [];
	const lastBlock = () => blocks.at(-1);
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		const fence = FENCE.exec(line);
		if (fence) {
			const body: string[] = [];
			for (i++; i < lines.length && !/^\s*```\s*$/.test(lines[i]); i++) body.push(lines[i]);
			blocks.push({ t: 'code', lang: fence[1], v: body.join('\n') });
			continue;
		}
		if (!line.trim()) {
			blocks.push({ t: 'p', lines: [] }); // a break; empty paragraphs are dropped below
			continue;
		}
		let m: RegExpExecArray | null;
		const prev = lastBlock();
		if ((m = HEAD.exec(line))) {
			blocks.push({ t: 'h', level: m[1].length as 1 | 2 | 3, c: parseInline(m[2]) });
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
