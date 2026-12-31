// The rich editor shows formatting as you type, but what it saves is the same
// plain text as before: one line per item, "[ ] " for to-dos, indented steps,
// "# " headings, ``` code blocks. These two functions convert between the
// editor's document and that text. Pure, so they run in tests.

import type { JSONContent } from '@tiptap/core';
import {
	fenceStart,
	isTable,
	linesOf,
	parseInline,
	readFence,
	readTable,
	writePicture,
	type Inline
} from '#lib/markdown.js';

type Mark = { type: string; attrs?: Record<string, unknown> };

// ---- document -> text

function wrap(text: string, marks: Mark[]): string {
	if (!text) return '';
	// spaces stay outside the marks ("** a **" would not read as bold)
	const [, lead, core, trail] = /^(\s*)(.*?)(\s*)$/s.exec(text)!;
	if (!core) return text;
	let s = core;
	const has = (t: string) => marks.some((m) => m.type === t);
	if (has('code')) s = s.includes('`') ? `\`\` ${s} \`\`` : `\`${s}\``;
	else {
		if (has('italic')) s = `*${s}*`;
		if (has('bold')) s = `**${s}**`;
		if (has('strike')) s = `~~${s}~~`;
	}
	const link = marks.find((m) => m.type === 'link');
	const href = typeof link?.attrs?.href === 'string' ? link.attrs.href : '';
	if (href) s = href === core ? href : `[${s}](${href})`;
	return lead + s + trail;
}

function inline(nodes: JSONContent[] = []): string {
	return nodes
		.map((n) => {
			if (n.type === 'text') return wrap(n.text ?? '', n.marks ?? []);
			if (n.type === 'image') {
				const alt = String(n.attrs?.alt ?? '');
				const { src, width, height } = n.attrs ?? {};
				if (!src) return '';
				return writePicture({ alt, src: String(src), w: Number(width), h: Number(height) });
			}
			if (n.type === 'hardBreak') return ' ';
			return inline(n.content);
		})
		.join('');
}

/** The text of a list item: its first paragraph, then nested lines indented. */
function itemLines(item: JSONContent, prefix: string, nested: (n: JSONContent) => string[]) {
	const [first, ...rest] = item.content ?? [];
	const lines = [prefix + (first?.type === 'paragraph' ? inline(first.content) : '')];
	for (const child of first?.type === 'paragraph' ? rest : (item.content ?? []))
		for (const l of nested(child)) lines.push(`  ${l}`);
	return lines;
}

const RULES: Record<string, string> = { left: ':---', center: ':---:', right: '---:' };
function tableLines(table: JSONContent): string[] {
	const rows = (table.content ?? []).map((r) => r.content ?? []);
	const cols = Array.from({ length: Math.max(...rows.map((r) => r.length)) }, (_, i) => i);
	const line = (row: JSONContent[]) =>
		`| ${cols
			.map((c) =>
				(row[c]?.content ?? [])
					.flatMap((n) => block(n))
					.join(' ')
					.replaceAll('|', '\\|')
			)
			.join(' | ')} |`;
	const rule = cols.map((c) => RULES[String(rows[0][c]?.attrs?.align)] ?? '---');
	return [line(rows[0]), `|${rule.join('|')}|`, ...rows.slice(1).map(line)];
}

function block(n: JSONContent, inTask = false): string[] {
	switch (n.type) {
		case 'paragraph':
			return [inline(n.content)];
		case 'heading':
			return [`${'#'.repeat(Number(n.attrs?.level ?? 1))} ${inline(n.content)}`];
		case 'codeBlock': {
			const lang = typeof n.attrs?.language === 'string' ? n.attrs.language : '';
			const code = (n.content ?? []).map((c) => c.text ?? '').join('');
			// longer than any in the code itself
			const mark = '`'.repeat(
				Math.max(3, ...[...code.matchAll(/`{3,}/g)].map((m) => m[0].length + 1))
			);
			return [mark + lang, ...code.split('\n'), mark];
		}
		case 'table':
			return tableLines(n);
		case 'horizontalRule':
			return ['---'];
		case 'blockquote':
			return (n.content ?? []).flatMap((c) => block(c)).map((l) => `> ${l}`);
		case 'bulletList':
			return (n.content ?? []).flatMap((li) => itemLines(li, '- ', (c) => block(c)));
		case 'orderedList': {
			const start = Number(n.attrs?.start ?? 1);
			return (n.content ?? []).flatMap((li, i) => itemLines(li, `${start + i}. `, (c) => block(c)));
		}
		case 'taskList':
			// a to-do at the top; inside a to-do, its steps (plain indented lines)
			return (n.content ?? []).flatMap((li) =>
				itemLines(li, li.attrs?.checked ? '[x] ' : inTask ? '' : '[ ] ', (c) => block(c, true))
			);
		default:
			return n.content ? n.content.flatMap((c) => block(c, inTask)) : [];
	}
}

/** The editor's document as Sketchroad's line text. */
export function docToText(doc: JSONContent): string {
	const lines = (doc.content ?? []).flatMap((n) => block(n));
	return lines
		.join('\n')
		.replace(/[ \t]+$/gm, '')
		.replace(/\n+$/, '');
}

// ---- text -> document

const text = (t: string, marks: Mark[] = []): JSONContent =>
	marks.length ? { type: 'text', text: t, marks } : { type: 'text', text: t };

function toNodes(parts: Inline[], marks: Mark[] = []): JSONContent[] {
	const out: JSONContent[] = [];
	// each mark once: the editor refuses a whole text for a link in a link
	const and = (m: Mark) => (marks.some((x) => x.type === m.type) ? marks : [...marks, m]);
	for (const p of parts) {
		if (p.t === 'text' && p.v) out.push(text(p.v, marks));
		else if (p.t === 'code' && p.v) out.push(text(p.v, and({ type: 'code' })));
		else if (p.t === 'b') out.push(...toNodes(p.c, and({ type: 'bold' })));
		else if (p.t === 'i') out.push(...toNodes(p.c, and({ type: 'italic' })));
		else if (p.t === 's') out.push(...toNodes(p.c, and({ type: 'strike' })));
		else if (p.t === 'link')
			out.push(...toNodes(p.c, and({ type: 'link', attrs: { href: p.href } })));
		else if (p.t === 'img')
			out.push({
				type: 'image',
				attrs: { src: p.src, alt: p.alt, ...(p.w && { width: p.w, height: p.h }) }
			});
		else if (p.t === 'tag') out.push(text(`+${p.v}`, marks));
	}
	return out;
}

/** One line of Markdown as editor nodes (text with marks, images). */
export function inlineNodes(md: string): JSONContent[] {
	return toNodes(parseInline(md, true));
}

const para = (md: string): JSONContent => {
	const content = inlineNodes(md);
	return content.length ? { type: 'paragraph', content } : { type: 'paragraph' };
};
const item = (type: string, md: string, checked = false): JSONContent => ({
	type,
	...(type === 'taskItem' && { attrs: { checked } }),
	content: [para(md)]
});

const HEAD = /^(#{1,6})\s+(.*?)(?:\s+#+)?\s*$/;
const HR = /^\s*(?:-{3,}|\*{3,}|_{3,})\s*$/;
const TASK = /^(?:[-*]\s*)?\[([\sxX]?)\]\s*(.*)$/;
const UL = /^\s*[-*•+]\s+(.*)$/;
const OL = /^\s*(\d+)[.)]\s+(.*)$/;
const QUOTE = /^\s*>\s?(.*)$/;
const INDENTED = /^[ \t]+\S/;
const STEP = /^(?:[-*•]\s+|\[[\sxX]?\]\s*)/;
const TICKED = /^\s*(?:[-*+]\s+)?\[[xX]\]/;

const isList = (n: JSONContent | undefined): n is JSONContent =>
	n?.type === 'bulletList' || n?.type === 'orderedList';

/** Puts an indented line where it belongs in the list above: a list in it, or more text. */
function nest(list: JSONContent, line: string) {
	const indent = /^[ \t]*/.exec(line)![0].replaceAll('\t', '  ').length;
	let li = list.content!.at(-1)!;
	for (let depth = 1; depth < Math.floor(indent / 2); depth++) {
		const inner = li.content!.at(-1);
		if (!isList(inner)) break;
		li = inner.content!.at(-1)!;
	}
	const bullet = UL.exec(line);
	const numbered = bullet ? null : OL.exec(line);
	if (!bullet && !numbered) {
		li.content!.push(para(line.trim()));
		return;
	}
	const type = bullet ? 'bulletList' : 'orderedList';
	const entry = item('listItem', bullet ? bullet[1] : numbered![2]);
	const inner = li.content!.at(-1);
	if (inner?.type === type) inner.content!.push(entry);
	else
		li.content!.push({
			type,
			...(numbered && { attrs: { start: Number(numbered[1]) } }),
			content: [entry]
		});
}

/** Sketchroad's line text as an editor document. */
export function textToDoc(input: string): JSONContent {
	const lines = linesOf(input);
	const out: JSONContent[] = [];
	const last = () => out.at(-1);
	for (let i = 0; i < lines.length; i++) {
		const line = lines[i];
		const prev = last();
		let m: RegExpExecArray | null;
		const fence = fenceStart(line);
		if (fence) {
			const { code, end } = readFence(lines, i, fence);
			i = end;
			out.push({
				type: 'codeBlock',
				attrs: { language: fence.lang || null },
				...(code && { content: [text(code)] })
			});
		} else if (isTable(line, lines[i + 1])) {
			const { align, head, rows, end } = readTable(lines, i);
			i = end;
			const row = (type: string, texts: string[]): JSONContent => ({
				type: 'tableRow',
				content: texts.map((t, c) => ({ type, attrs: { align: align[c] }, content: [para(t)] }))
			});
			out.push({
				type: 'table',
				content: [row('tableHeader', head), ...rows.map((r) => row('tableCell', r))]
			});
		} else if (INDENTED.test(line) && prev?.type === 'taskList') {
			// a step of the to-do above
			const todo = prev.content!.at(-1)!;
			const steps = todo.content![1] ?? { type: 'taskList', content: [] };
			steps.content!.push(item('taskItem', line.trim().replace(STEP, ''), TICKED.test(line)));
			todo.content![1] = steps;
		} else if (INDENTED.test(line) && isList(prev)) {
			nest(prev, line);
		} else if ((m = HEAD.exec(line))) {
			const content = inlineNodes(m[2]);
			out.push({ type: 'heading', attrs: { level: Math.min(3, m[1].length) }, content });
		} else if (HR.test(line)) {
			out.push({ type: 'horizontalRule' });
		} else if ((m = TASK.exec(line))) {
			if (prev?.type === 'taskList') prev.content!.push(item('taskItem', m[2], TICKED.test(line)));
			else out.push({ type: 'taskList', content: [item('taskItem', m[2], TICKED.test(line))] });
		} else if ((m = UL.exec(line))) {
			if (prev?.type === 'bulletList') prev.content!.push(item('listItem', m[1]));
			else out.push({ type: 'bulletList', content: [item('listItem', m[1])] });
		} else if ((m = OL.exec(line))) {
			if (prev?.type === 'orderedList') prev.content!.push(item('listItem', m[2]));
			else
				out.push({
					type: 'orderedList',
					attrs: { start: Number(m[1]) },
					content: [item('listItem', m[2])]
				});
		} else if ((m = QUOTE.exec(line))) {
			if (prev?.type === 'blockquote') prev.content!.push(para(m[1]));
			else out.push({ type: 'blockquote', content: [para(m[1])] });
		} else {
			out.push(para(line.trim()));
		}
	}
	// drop the empty last line an empty text would otherwise leave
	if (out.length > 1 && last()?.type === 'paragraph' && !last()?.content) out.pop();
	return { type: 'doc', content: out.length ? out : [{ type: 'paragraph' }] };
}
