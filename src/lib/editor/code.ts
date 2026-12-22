// Small code-editor habits inside a code block, as pure text edits:
//   ( [ { " ' `  insert the pair, caret in the middle (or wrap a selection)
//   ) ] } " ' `  step over the closing one that's already there
//   Backspace    in an empty pair removes both
//   Enter        keeps the line's indent; between { } opens an indented line
//   Tab / ⇧Tab   indent or outdent (each selected line)
// Offsets are within the code block's text. null = let the editor do its usual thing.

export type CodeEdit =
	| { from: number; to: number; insert: string; caret: number; caretEnd?: number }
	| { exit: true; trim: number };

const PAIRS: Record<string, string> = {
	'(': ')',
	'[': ']',
	'{': '}',
	'"': '"',
	"'": "'",
	'`': '`'
};
const CLOSERS = new Set([')', ']', '}', '"', "'", '`']);
const QUOTES = new Set(['"', "'", '`']);
export const INDENT = '  ';

const lineStart = (text: string, pos: number) => text.lastIndexOf('\n', pos - 1) + 1;
const indentOf = (line: string) => /^[ \t]*/.exec(line)![0];

export function codeKey(
	key: string,
	text: string,
	start: number,
	end: number,
	shift = false
): CodeEdit | null {
	const prev = text[start - 1] ?? '';
	const next = text[end] ?? '';
	const collapsed = start === end;

	if (key in PAIRS) {
		const close = PAIRS[key];
		if (!collapsed) {
			const inner = text.slice(start, end);
			return {
				from: start,
				to: end,
				insert: key + inner + close,
				caret: start + 1,
				caretEnd: end + 1
			};
		}
		if (QUOTES.has(key)) {
			if (next === key) return { from: start, to: start, insert: '', caret: start + 1 };
			if (/\w/.test(prev)) return null; // don't, it's
		}
		if (/\w/.test(next)) return null; // typing before a word: no pair
		return { from: start, to: start, insert: key + close, caret: start + 1 };
	}

	if (CLOSERS.has(key) && collapsed && next === key)
		return { from: start, to: start, insert: '', caret: start + 1 };

	if (key === 'Backspace' && collapsed && prev && PAIRS[prev] === next)
		return { from: start - 1, to: start + 1, insert: '', caret: start - 1 };

	if (key === 'Enter' && collapsed) {
		// Enter on two empty lines at the end leaves the code block
		if (start === text.length && /\n[ \t]*\n[ \t]*$/.test(text)) {
			const trim = text.length - text.replace(/\n[ \t]*\n[ \t]*$/, '').length;
			return { exit: true, trim };
		}
		const indent = indentOf(text.slice(lineStart(text, start), start));
		if (prev in PAIRS && !QUOTES.has(prev)) {
			const inside = `\n${indent}${INDENT}`;
			const after = PAIRS[prev] === next ? `\n${indent}` : '';
			return {
				from: start,
				to: start,
				insert: inside + after,
				caret: start + inside.length
			};
		}
		return { from: start, to: start, insert: `\n${indent}`, caret: start + 1 + indent.length };
	}

	if (key === 'Tab') {
		const first = lineStart(text, start);
		const multi = text.slice(start, end).includes('\n');
		if (!shift && !multi && collapsed)
			return { from: start, to: start, insert: INDENT, caret: start + INDENT.length };
		const lastEnd = text.indexOf('\n', end);
		const block = text.slice(first, lastEnd < 0 ? text.length : lastEnd);
		const lines = block.split('\n');
		let removedFirst = 0;
		const changed = lines.map((l, i) => {
			if (!shift) return INDENT + l;
			const cut = /^( {1,2}|\t)/.exec(l)?.[0].length ?? 0;
			if (i === 0) removedFirst = cut;
			return l.slice(cut);
		});
		const insert = changed.join('\n');
		const delta = insert.length - block.length;
		const firstShift = shift ? -removedFirst : INDENT.length;
		return {
			from: first,
			to: first + block.length,
			insert,
			caret: Math.max(first, start + firstShift),
			caretEnd: collapsed ? undefined : end + delta
		};
	}
	return null;
}

/** "```" or "```lang" typed on a line of its own: the code block it asks for, or null. */
export function fenceOf(line: string): { language: string | null } | null {
	const m = /^```([\w+#-]*)$/.exec(line.trim());
	return m ? { language: m[1] || null } : null;
}
