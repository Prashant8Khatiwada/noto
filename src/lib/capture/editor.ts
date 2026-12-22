// Pure helpers for the writing box: what menu to show at the caret, the
// options in it, and what Enter should do. Kept free of the DOM so it's testable.

import { addDays, dayLabel, type Day } from '#lib/utils/day.js';

export type Trigger = { kind: 'project' | 'date' | 'command'; query: string; start: number };

/** What the user is typing at the caret: "#pro", "@to" or "/he" (at the start of a line). */
export function findTrigger(before: string): Trigger | null {
	if (inCode(before)) return null;
	let m = /(?:^|\s)#([a-z0-9-]*)$/i.exec(before);
	if (m) return { kind: 'project', query: m[1].toLowerCase(), start: before.length - m[1].length };
	m = /(?:^|\s)@([a-z0-9]*)$/i.exec(before);
	if (m) return { kind: 'date', query: m[1].toLowerCase(), start: before.length - m[1].length };
	m = /(?:^|\n)[ \t]*\/([a-z0-9 ]*)$/i.exec(before);
	if (m && m[1].length <= 16)
		return {
			kind: 'command',
			query: m[1].toLowerCase().trim(),
			start: before.length - m[1].length - 1
		};
	return null;
}

/** True when the caret is inside an unclosed ``` block. */
export function inCode(before: string) {
	return (before.match(/^\s*```/gm)?.length ?? 0) % 2 === 1;
}

export type Command = {
	key: string;
	label: string;
	hint: string;
	/** text that replaces "/query"; | marks where the caret goes */
	insert: string;
	words: string;
};

export const COMMANDS: Command[] = [
	{ key: 'h1', label: 'Heading 1', hint: '#', insert: '# |', words: 'heading title h1 big' },
	{ key: 'h2', label: 'Heading 2', hint: '##', insert: '## |', words: 'heading h2 medium' },
	{ key: 'h3', label: 'Heading 3', hint: '###', insert: '### |', words: 'heading h3 small' },
	{ key: 'todo', label: 'To-do', hint: '[]', insert: '[ ] |', words: 'todo task check' },
	{ key: 'question', label: 'Question', hint: '?', insert: '? |', words: 'question loop ask' },
	{ key: 'ul', label: 'Bullet list', hint: '-', insert: '- |', words: 'bullet list unordered' },
	{ key: 'ol', label: 'Numbered list', hint: '1.', insert: '1. |', words: 'numbered list ordered' },
	{ key: 'quote', label: 'Quote', hint: '>', insert: '> |', words: 'quote blockquote' },
	{
		key: 'code',
		label: 'Code block',
		hint: '```',
		insert: '```\n|\n```',
		words: 'code block snippet'
	},
	{ key: 'hr', label: 'Divider', hint: '---', insert: '---\n|', words: 'divider line hr separator' }
];

export function matchCommands(query: string): Command[] {
	if (!query) return COMMANDS;
	return COMMANDS.filter(
		(c) =>
			c.key.startsWith(query) || c.label.toLowerCase().includes(query) || c.words.includes(query)
	);
}

export type DateOption = { word: string; label: string; hint: string };

const WEEKDAY = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const WEEKDAY_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** Dates offered after @: today, tomorrow, the next five weekdays, next week, someday. */
export function dateOptions(today: Day, query: string): DateOption[] {
	const all: DateOption[] = [
		{ word: 'today', label: 'Today', hint: '' },
		{ word: 'tomorrow', label: 'Tomorrow', hint: '' }
	];
	for (let n = 2; n <= 6; n++) {
		const day = addDays(today, n);
		const wd = new Date(`${day}T00:00:00Z`).getUTCDay();
		all.push({ word: WEEKDAY[wd], label: WEEKDAY_LONG[wd], hint: dayLabel(day, today) });
	}
	all.push({ word: 'nextweek', label: 'Next week', hint: dayLabel(addDays(today, 7), today) });
	all.push({ word: 'someday', label: 'Someday', hint: 'no date' });
	return query
		? all.filter((o) => o.word.startsWith(query) || o.label.toLowerCase().startsWith(query))
		: all;
}

/**
 * What Enter does at the caret (without Shift / Cmd):
 *   'save'     save the text
 *   'newline'  a plain new line (inside a code block, or a note started with a heading)
 *   { insert } continue a list: the text to type, e.g. "\n- " or "\n3. "
 *   { endList } the list item is empty: remove its marker instead
 */
export type EnterAction = 'save' | 'newline' | { insert: string } | { endList: number };

/**
 * Typing "[" at the start of a line makes it a to-do box: "[ ] ". Mid-line it
 * stays a "[" (links), and so does any "[" inside code.
 */
export function autoBox(before: string) {
	const line = before.slice(before.lastIndexOf('\n') + 1);
	return /^\s*(?:[-*]\s+)?$/.test(line) && !inCode(before);
}

export function enterAction(text: string, caret: number): EnterAction {
	const before = text.slice(0, caret);
	if (inCode(before)) return 'newline';
	const lineStart = before.lastIndexOf('\n') + 1;
	const line = before.slice(lineStart);
	const list = /^(\s*)([-*•]|\d+[.)]|>)(\s+)(.*)$/.exec(line);
	if (list && !/^\[\s?\]/.test(list[4])) {
		const [, indent, mark, gap, rest] = list;
		if (!rest.trim()) return { endList: line.length };
		const num = /^(\d+)([.)])$/.exec(mark);
		const next = num ? `${Number(num[1]) + 1}${num[2]}` : mark;
		return { insert: `\n${indent}${next}${gap}` };
	}
	// inside a block that starts with a heading (until an empty line): keep writing
	const block = before.split(/\n[ \t]*\n/).at(-1) ?? '';
	if (/^#{1,3}\s+\S/.test(block.trimStart())) return 'newline';
	return 'save';
}
