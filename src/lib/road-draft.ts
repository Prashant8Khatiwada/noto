// A roadmap while it's being drawn: stops, each with a page to write on and a list
// of things in it. Between the saved lines, a pasted list and the editor.
import { MAX_DOC } from '#lib/docs.js';
import { linksIn, readerKeys, type RoadPage } from './published.js';
import { tidyQuiz, type Question } from './quiz.js';
import { stopName } from './roadmap.js';
import { iconFor, isRoadIcon } from './road-icons.js';
import { MAX_STOPS } from './schemas/roadmap.js';
import { fit, MAX_LEVEL, parseOutline, type NodeKind, type RoadNode } from './outline.js';

/** Something in a stop. Level 2: an option of a choice, or a part of the thing above it. */
export type Part = {
	key: string;
	id?: string;
	/** the to-do in the project it's made of */
	item?: string;
	level: 1 | 2;
	kind: NodeKind;
	title: string;
	url: string;
	note: string;
};
export type DraftStop = {
	key: string;
	id?: string;
	item?: string;
	title: string;
	label: string;
	icon: string;
	/** its picture came from its name, or was chosen by hand and stays */
	drew?: 'name' | 'hand';
	/** the page: anything, as Markdown */
	note: string;
	parts: Part[];
	/** asked at the end of it */
	quiz: Question[];
	/** what comes after waits until it's answered */
	quizMust: boolean;
};
export type DraftLine = {
	id?: string;
	item?: string;
	level: number;
	kind: NodeKind;
	title: string;
	url: string;
	note: string;
	label: string;
	icon: string;
	quiz?: Question[];
	quizMust?: boolean;
};

let n = 0;
const key = () => `new-${n++}`;
export const newPart = (part: Partial<Part> = {}): Part => ({
	key: key(),
	level: 1,
	kind: 'STEP',
	title: '',
	url: '',
	note: '',
	...part
});
export const newStop = (stop: Partial<DraftStop> = {}): DraftStop => ({
	key: key(),
	title: '',
	label: '',
	icon: '',
	note: '',
	parts: [],
	quiz: [],
	quizMust: false,
	...stop
});

/** While a new stop gets its name, its ring gets the picture that goes with it. */
export function drawIcon(stop: DraftStop) {
	if (stop.id || stop.drew === 'hand') return;
	const icon = iconFor(stop.title);
	if (icon) {
		stop.icon = icon;
		stop.drew = 'name';
	} else if (stop.drew === 'name') stop.icon = '';
}

export const toDraft = (
	stages: RoadNode[],
	quizzes: Partial<Record<string, { must: boolean; questions: Question[] }>> = {}
): DraftStop[] =>
	stages.map((s) => ({
		key: s.id,
		id: s.id,
		title: s.title,
		label: s.label,
		icon: s.icon,
		note: s.note,
		parts: s.children.flatMap((c) => [c, ...c.children].map((p) => partOf(p, p === c ? 1 : 2))),
		quiz: quizzes[s.id]?.questions ?? [],
		quizMust: quizzes[s.id]?.must ?? false
	}));
const partOf = ({ id, kind, title, url, note }: RoadNode, level: 1 | 2): Part => ({
	key: id,
	id,
	level,
	kind,
	title,
	url,
	note
});

const FILES = /!?\[[^\]\n]*\]\(\/files\/[^)\s]+\)/g;

/** A to-do's text as a stop: what comes before the colon goes above it, its links go in it,
 * its pictures and files on its page. */
export function stopOf(body: string) {
	const lines = body.split('\n');
	const at = Math.max(
		0,
		lines.findIndex((l) => l.trim())
	);
	const files = lines[at].match(FILES) ?? [];
	const first = lines[at].replace(FILES, '');
	const links = linksIn(first);
	const { phase, title } = stopName(first.replace(/(?<!\()https?:\/\/\S+/g, ''));
	return {
		label: phase.slice(0, 40),
		title: (
			title.replace(/[\s:–—-]+$/, '') ||
			links[0]?.label ||
			(files.length ? 'Picture or file' : 'Stop')
		).slice(0, 200),
		note: [...files, ...lines.slice(at + 1)].join('\n').trim().slice(0, MAX_DOC),
		links
	};
}
export type TodoRow = { id: string; body: string; children: { id: string; body: string }[] };
/** A to-do of the project, put on the road with its steps. */
export function todoStop(todo: TodoRow): DraftStop {
	const { links, ...stop } = stopOf(todo.body);
	return newStop({
		...stop,
		item: todo.id,
		parts: [
			...todo.children.map((c) => {
				const s = stopOf(c.body);
				const title = (s.label ? `${s.label}: ${s.title}` : s.title).slice(0, 200);
				return newPart({ item: c.id, title, note: s.note, url: s.links[0]?.url ?? '' });
			}),
			...links.map((l) => newPart({ kind: 'LINK', title: l.label.slice(0, 200), url: l.url }))
		]
	});
}

/** A pasted list: its top lines are stops, what's under them is in them. */
export function draftOf(text: string): DraftStop[] {
	const lines = parseOutline(text);
	// one heading over everything is what the list is about, not a stop
	const tops = lines.filter((l) => !l.level).length;
	const by = tops === 1 && lines.some((l) => l.level === 1) ? 1 : 0;
	const stops: DraftStop[] = [];
	for (const l of lines.slice(by)) {
		const level = l.level - by;
		const url = /https?:\/\/\S+/.exec(l.title)?.[0] ?? '';
		const title =
			(url ? l.title.replace(url, '').replace(/[\s:–—-]+$/, '') : l.title) || hostOf(url);
		if (!level) {
			const parts = url ? [newPart({ kind: 'LINK', title: hostOf(url), url })] : [];
			stops.push(newStop({ title, parts }));
			drawIcon(stops[stops.length - 1]);
		} else {
			const kind = title.endsWith('?') && !url ? 'QUESTION' : 'STEP';
			stops.at(-1)?.parts.push(newPart({ level: level === 1 ? 1 : 2, kind, title, url }));
		}
	}
	return stops;
}

/** "example.com/x" as typed → a full address; '' if it isn't one. */
export function toUrl(text: string): string {
	const t = text.trim();
	if (!t || /\s/.test(t)) return '';
	try {
		const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(t) ? t : `https://${t}`);
		return /^https?:$/.test(url.protocol) && url.hostname.includes('.') ? url.href : '';
	} catch {
		return '';
	}
}
export function hostOf(url: string): string {
	try {
		return new URL(url).hostname.replace(/^www\./, '');
	} catch {
		return '';
	}
}

const BOX = /^\s*(?:[-*]\s+)?\[[ x]?\]\s+(\S.*)$/i;
const ASK = /^\?\s+(\S.*)$/;
/** A line written with formatting as a part: plain words, its link, its pictures and files. */
function written(line: string, kind: NodeKind): Part {
	const files: string[] = [];
	let url = '';
	const title = line
		.replace(/!?\[([^\]]*)\]\(([^)\s]+)\)/g, (all: string, label: string, to: string) => {
			if (!to.startsWith('/files/')) {
				url ||= toUrl(to);
				return label;
			}
			files.push(all);
			return '';
		})
		.replace(/https?:\/\/\S+/, (all: string) => {
			if (url) return all;
			url = toUrl(all);
			return '';
		})
		.replace(/\*\*|`/g, '')
		.trim();
	return newPart({ kind, title: title.slice(0, 200), url, note: files.join('\n') });
}
/** Boxes and questions written on a stop's page: real ones, so they can be ticked and answered. */
export function liftParts(note: string): { note: string; parts: Part[] } {
	const parts: Part[] = [];
	let code = false;
	const kept = note.split('\n').filter((line) => {
		if (/^\s*```/.test(line)) code = !code;
		if (code) return true;
		const box = BOX.exec(line);
		const ask = box ? null : ASK.exec(line);
		if (box) parts.push(written(box[1], 'STEP'));
		if (ask) parts.push(written(ask[1], 'QUESTION'));
		return !box && !ask;
	});
	return { note: parts.length ? kept.join('\n').trim() : note, parts };
}

const firstLine = (text: string) =>
	(text.split('\n').find((l) => l.trim()) ?? '').replace(/^[#>\-*\s]+/, '').slice(0, 200);

/** What gets saved. Empty things are left out; something without a name gets one. */
export function toLines(stops: DraftStop[]): DraftLine[] {
	const out: DraftLine[] = [];
	for (const [i, s] of stops.entries()) {
		const page = liftParts(s.note);
		const kept: DraftLine[] = [];
		// an address typed in the name of a stop is a link in it
		const own = /https?:\/\//.test(s.title) ? stopOf(s.title) : null;
		const name = own ? [own.label, own.title].filter(Boolean).join(': ') : s.title.trim();
		const links = (own?.links ?? []).map((l) =>
			newPart({ kind: 'LINK', title: l.label.slice(0, 200), url: l.url })
		);
		for (const p of [...s.parts, ...page.parts, ...links]) {
			const { id, item, level, kind } = p;
			let { title, url, note } = p;
			// and in the name of a step, the step's
			if (!url.trim() && kind !== 'CHOICE' && /https?:\/\//.test(title)) {
				const w = written(title, kind);
				({ title, url } = w);
				note = [w.note, note].filter(Boolean).join('\n');
			}
			// not an address: kept as typed, and saving says so
			const address = toUrl(url) || url.trim();
			const called =
				title.trim() ||
				hostOf(address) ||
				(note.includes('](/files/') ? 'Picture or file' : firstLine(note)) ||
				// a choice counts by its options
				(kind === 'CHOICE' ? 'Pick one' : '');
			if (called)
				kept.push({
					id,
					item,
					level,
					kind,
					title: called,
					url: address,
					note,
					label: '',
					icon: ''
				});
		}
		// a choice nobody filled in
		const parts = kept.filter(
			(p, k) => p.title !== 'Pick one' || (kept[k + 1]?.level ?? 0) > p.level
		);
		const quiz = tidyQuiz(s.quiz);
		const named = s.title.trim() || s.label.trim() || page.note.trim();
		if (!named && !parts.length && !quiz.length) continue;
		out.push({
			id: s.id,
			item: s.item,
			level: 0,
			kind: 'STEP',
			title: name.slice(0, 200) || s.label.trim() || `Stop ${i + 1}`,
			url: '',
			note: page.note,
			label: s.title.trim() ? s.label.trim() : '',
			icon: s.icon,
			quiz,
			quizMust: s.quizMust && quiz.length > 0
		});
		out.push(...parts);
	}
	return fit(out).map((l) => ({ ...l, level: Math.min(l.level, MAX_LEVEL) }));
}

/** Formatted text as plain words, for places that show it as it is. */
export const plainText = (text: string) =>
	text
		.replace(/!\[[^\]]*\]\([^)]*\)/g, '')
		.replace(/\[([^\]]+)\]\(([^)]*)\)/g, '$1')
		.replace(/^\s*(?:#{1,3}|>|[-*•])\s+/gm, '')
		.replace(/[*`]|(?<!\w)_|_(?!\w)/g, '')
		.replace(/\n{3,}/g, '\n\n')
		.trim();

/**
 * A published page as a roadmap of one's own: its stops, steps and links, and at the
 * end what the author decided and kept. `done` goes with the lines.
 */
export function linesOfPage(
	page: RoadPage,
	ticked: string[]
): { description: string; lines: DraftLine[]; done: boolean[] } {
	const has = new Set(ticked);
	const keys = readerKeys(page);
	const lines: DraftLine[] = [];
	const done: boolean[] = [];
	const put = (level: number, part: Part, more: Partial<DraftLine> = {}, on = false) => {
		const { kind, url, note } = part;
		const title = part.title.trim() || hostOf(url) || 'Picture or file';
		lines.push({ level, kind, title, url, note, label: '', icon: '', ...more });
		done.push(on);
	};
	for (const [i, s] of page.stops.entries()) {
		const stop = newPart({ title: s.title.slice(0, 200), note: s.note });
		put(
			0,
			stop,
			{
				label: s.phase.slice(0, 40),
				icon: isRoadIcon(s.icon ?? '') ? s.icon : '',
				...(s.quiz && { quiz: s.quiz.questions, quizMust: s.quiz.must })
			},
			has.has(keys[i].key)
		);
		for (const [k, step] of s.steps.entries()) {
			const { level = 1, kind = 'STEP', note = '' } = s.more?.[k] ?? {};
			const part = written(step, kind);
			const words = [part.note, note].filter(Boolean).join('\n');
			put(level, { ...part, note: words }, {}, has.has(keys[i].steps[k]));
		}
		for (const l of s.links) {
			const url = toUrl(l.url);
			if (url)
				put(1, newPart({ kind: 'LINK', title: l.label.slice(0, 200), url, note: l.note ?? '' }));
		}
	}
	const kept = [
		...page.decisions.map((d) => `## ${d.title}\n${d.decision}\n\n${d.reasoning}`),
		...page.notes
	].join('\n\n');
	const cut = (text: string, most: number) =>
		text.length > most ? `${text.slice(0, most)}…` : text;
	if (kept) {
		const last = newPart({ title: `What ${page.author} decided and kept`, note: cut(kept, 9900) });
		// a road that's full has no room for one more stop: then it's in the last one
		if (page.stops.length < MAX_STOPS) put(0, last, { icon: 'idea' });
		else put(1, last);
	}
	const intro = plainText(page.intro);
	return { description: cut(intro, 1900), lines, done };
}
