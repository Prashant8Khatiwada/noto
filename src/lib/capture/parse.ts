// Turns what you type into the capture bar into items. Pure code: it runs in
// the browser for the live preview and on the server when saving.
//
//   Buy milk                      -> a note
//   [] Renew passport @fri        -> a to-do on Friday
//   ? Does the lease allow pets   -> a question (stays open until answered)
//   #move-to-berlin               -> files it into that project
//   +urgent                       -> a tag (stays in the text, collected in `tags`)
//   indented lines under a to-do  -> its checklist steps

import { fenceEnds, fenceStart, type Fence } from '#lib/markdown.js';
import { addDays, isDay, type Day } from '#lib/utils/day.js';
import { videoOf } from '#lib/video.js';

export type ItemKind = 'NOTE' | 'TODO' | 'LOOP';

export type ParsedItem = {
	type: ItemKind;
	body: string;
	/** project slug from #tag, if any */
	project: string | null;
	/** undefined = no @date given (use the default); null = @someday */
	day: Day | null | undefined;
	steps: string[];
	/** +tags written anywhere in the text, lowercased, unique */
	tags: string[];
};

const TAG = /(?<![\w+])\+([a-z][a-z0-9-]{0,39})(?![\w+])/gi;

/** A long text that was pasted: one note as it is, whatever its lines look like. */
export function wholeNote(input: string): ParsedItem[] {
	const body = input.replace(/\0/g, '').replace(/\r\n?/g, '\n').trim();
	if (!body) return [];
	return [{ type: 'NOTE', body, project: null, day: undefined, steps: [], tags: tagsOf(body) }];
}

/** The +tags in a piece of text (outside code), lowercased and unique. */
export function tagsOf(text: string): string[] {
	const plain = text.replace(/(`{3,}|~{3,})[\s\S]*?(\1|$)/g, '').replace(/`[^`\n]*`/g, '');
	return [...new Set([...plain.matchAll(TAG)].map((m) => m[1].toLowerCase()))];
}

const TODO_PREFIX = /^(?:[-*]\s*)?\[\s?\]\s*/;
const LOOP_PREFIX = /^\?\s+/;
const BULLET = /^(?:[-*•]\s+|\[\s?\]\s*)/;
const PROJECT_TAG = /(^|\s)#([a-z0-9][a-z0-9-]*)/i;
const DATE_TAG = /(^|\s)@([a-z0-9+-]+)(?:\s+(\d{1,2})(?=\s|$))?/i;

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
const MONTHS = [
	'january',
	'february',
	'march',
	'april',
	'may',
	'june',
	'july',
	'august',
	'september',
	'october',
	'november',
	'december'
];

/** 'fri', 'frid', 'friday' -> index of 'friday'; at least 3 letters */
const lookup = (names: string[], word: string) =>
	word.length >= 3 ? names.findIndex((n) => n.startsWith(word)) : -1;

const pad = (n: number) => String(n).padStart(2, '0');

/** Resolves the word after @ to a day. undefined = not a date, so it stays in the text. */
export function parseDateWord(
	word: string,
	num: string | undefined,
	today: Day
): Day | null | undefined {
	const w = word.toLowerCase();
	if (w === 'today' || w === 'tod') return today;
	if (w === 'tomorrow' || w === 'tmr' || w === 'tom') return addDays(today, 1);
	if (w === 'someday' || w === 'later') return null;
	if (w === 'nextweek') return addDays(today, 7);
	if (isDay(w)) return w;

	const rel = /^\+?(\d{1,3})d$/.exec(w); // @3d, @+3d
	if (rel) return addDays(today, Number(rel[1]));

	const wd = lookup(WEEKDAYS, w);
	if (wd >= 0) {
		const cur = new Date(`${today}T00:00:00Z`).getUTCDay();
		return addDays(today, (wd - cur + 7) % 7 || 7); // always ahead: @fri on a Friday = next Friday
	}

	// @jan 5, @jan5, @january 5
	const m = /^([a-z]+)(\d{1,2})?$/.exec(w);
	const mi = m ? lookup(MONTHS, m[1]) : -1;
	const dayNum = Number(m?.[2] ?? num);
	if (mi >= 0 && dayNum >= 1 && dayNum <= 31) {
		// the next time that date comes round, today included
		const year = Number(today.slice(0, 4));
		for (const y of [year, year + 1]) {
			const candidate = `${y}-${pad(mi + 1)}-${pad(dayNum)}`;
			if (isDay(candidate) && candidate >= today) return candidate;
		}
	}
	return undefined;
}

/** Finds an @date and removes it from the text; "@jan 5" also takes the number after it. */
function takeDate(text: string, today: Day) {
	const m = DATE_TAG.exec(text);
	if (!m) return { text, day: undefined };
	const [whole, lead, word, num] = m;
	// the word alone first ("@fri 3 copies" keeps the 3); a month needs the number ("@jan 5")
	let day = parseDateWord(word, undefined, today);
	let used = `${lead}@${word}`;
	if (day === undefined && num) {
		day = parseDateWord(word, num, today);
		used = whole;
	}
	if (day === undefined) return { text, day: undefined };
	return { text: text.replace(used, lead), day };
}

function parseLine(line: string, today: Day): Omit<ParsedItem, 'steps' | 'tags'> {
	let text = line.trim();
	let type: ItemKind = 'NOTE';
	if (TODO_PREFIX.test(text)) {
		type = 'TODO';
		text = text.replace(TODO_PREFIX, '');
	} else if (LOOP_PREFIX.test(text)) {
		type = 'LOOP';
		text = text.replace(LOOP_PREFIX, '');
	}

	let project: string | null = null;
	const tag = PROJECT_TAG.exec(text);
	if (tag) {
		project = tag[2].toLowerCase();
		text = text.replace(tag[0], tag[1]);
	}

	const date = takeDate(text, today);
	text = date.text;

	return { type, body: text.replace(/\s+/g, ' ').trim(), project, day: date.day };
}

const isIndented = (line: string) => /^[ \t]+\S/.test(line);
const HEADING = /^(#{1,6})\s+\S/;
// lines that go on a document after an empty line; a plain one could be the next note
const GOES_ON =
	/^\s*(?:#{1,6}\s+\S|[-*•+]\s+\S|\d+[.)]\s+\S|>|\||`{3,}|~{3,}|(?:-{3,}|\*{3,}|_{3,})\s*$)/;
const LIST_LINE = /^\s*(?:[-*•+]\s+(?!\[\s?\])|\d+[.)]\s+|>\s?|\|)/;

/** A line with nothing on it but files and pictures that were attached. */
const ONLY_FILES = /^(?:!?\[[^\]\n]*\]\(\/files\/[0-9a-f-]{36}(?:\s+"[^"\n]*")?\)\s*)+$/;
/** ... or with nothing but the address of a video */
const isVideo = (line: string) => !/\s/.test(line.trim()) && !!videoOf(line.trim());
const onlyFiles = (body: string) =>
	body.split('\n').every((l) => ONLY_FILES.test(l.trim()) || isVideo(l));
/** Does this line go with the words above it? A list of videos stays one note for each. */
const goesWith = (body: string, line: string) =>
	ONLY_FILES.test(line.trim()) || (isVideo(line) && !body.split(/\s/).some(isVideo));

/** Does a line after an empty one still belong to the note that began with a heading? */
function continues(body: string, line: string, level: number): boolean {
	const s = line.trim();
	const heading = HEADING.exec(s);
	// the next heading of the same size is the next note
	if (heading) return heading[1].length > level;
	// a document, with parts or code in it: all of it, its checklists too
	if (/\n\s*(?:#{1,6}\s+\S|`{3,}|~{3,})/.test(body)) return true;
	if (TODO_PREFIX.test(s) || LOOP_PREFIX.test(s)) return false;
	return !body.includes('\n') || GOES_ON.test(line);
}

/**
 * Splits the text into items: usually one per line, but some lines belong together.
 *   - indented lines: steps of the to-do above, or more lines of the note above
 *   - a heading ("# Title") starts a note. After an empty line it goes on if what follows is
 *     Markdown too, so a pasted document stays one note, its checklists too; "[]", "?" or a plain line after a
 *     short note is the next thing
 *   - a ``` code block stays whole, and nothing inside it is read as #tags or @dates
 *   - a line with only attached files, or a video's address, belongs to the line above it, or
 *     else to the one below
 *   - list, quote and table lines ("- ", "1. ", "> ", "| ") right under a note join that note
 */
export function parseCapture(input: string, today: Day): ParsedItem[] {
	const items: ParsedItem[] = [];
	let fence: Fence | null = null;
	let docOpen = false; // the last item takes following lines (after a heading)
	let gap = false; // an empty line in the last item, if it goes on
	let level = 0; // of the heading it started with
	let dent = 0; // how far the list in the last item was indented
	let close = false; // no empty line since the last item
	let joinable = false; // the last item is a note that list lines may join
	// (the database can't hold the character \0)
	for (const raw of input.replace(/\0/g, '').replace(/\r\n?/g, '\n').split('\n')) {
		const parent = items.at(-1);
		if (fence && parent) {
			parent.body += `\n${raw}`;
			if (fenceEnds(raw, fence)) fence = null;
			continue;
		}
		if (!raw.trim()) {
			gap = docOpen;
			joinable = close = false;
			continue;
		}
		if (gap && parent) {
			gap = false;
			docOpen = continues(parent.body, raw, level);
			if (docOpen) parent.body += '\n';
		}
		const opens = fenceStart(raw);
		if (opens) {
			fence = opens;
			if (parent && parent.type === 'NOTE' && (docOpen || joinable))
				parent.body += `\n${raw.trimEnd()}`;
			else
				items.push({
					type: 'NOTE',
					body: raw.trim(),
					project: null,
					day: undefined,
					steps: [],
					tags: []
				});
			joinable = true;
			continue;
		}
		if (parent && docOpen) {
			parent.body += `\n${raw.trimEnd()}`;
			continue;
		}
		if (parent && isIndented(raw)) {
			const text = raw.trim().replace(BULLET, '').trim();
			if (!text) continue;
			// under a to-do: a checklist step; under a note or question: more lines of it
			if (parent.type === 'TODO') parent.steps.push(text);
			else {
				// a list in a list stays one; what the whole list was indented by goes
				const deep = raw.length - raw.trimStart().length;
				const inList = LIST_LINE.test(parent.body.split('\n').at(-1) ?? '');
				if (!inList) dent = deep;
				parent.body += `\n${LIST_LINE.test(raw) ? raw.trimEnd().slice(Math.min(deep, dent)) : raw.trim()}`;
			}
			continue;
		}
		if (parent && parent.type === 'NOTE' && joinable && LIST_LINE.test(raw)) {
			parent.body += `\n${raw.trimEnd()}`;
			continue;
		}
		if (parent && close && goesWith(parent.body, raw)) {
			// a to-do or question is one line
			parent.body += `${parent.type === 'NOTE' ? '\n' : ' '}${raw.trim()}`;
			continue;
		}
		const item = parseLine(raw, today);
		if (!item.body) continue;
		const heading = HEADING.exec(raw.trim());
		if (heading) {
			level = heading[1].length;
			// keep the heading marks; tags and dates on the heading line still count
			item.type = 'NOTE';
			docOpen = true;
		}
		if (parent && close && parent.type === 'NOTE' && onlyFiles(parent.body) && !isVideo(raw)) {
			// the files came first; a title stays at the top
			if (item.type !== 'NOTE') item.body += ` ${parent.body.replaceAll('\n', ' ')}`;
			else if (heading) item.body += `\n${parent.body}`;
			else item.body = `${parent.body}\n${item.body}`;
			items.pop();
		}
		items.push({ ...item, steps: [], tags: [] });
		close = true;
		dent = 0;
		joinable = item.type === 'NOTE';
	}
	for (const item of items) item.tags = tagsOf(item.body);
	return items;
}
