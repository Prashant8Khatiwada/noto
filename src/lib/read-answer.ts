// The answer an AI gave to our prompt, as a draft. It should be the JSON the prompt asks
// for; often it nearly is. Names, types and forms that can only mean one thing are put
// right, and a plain list is read as one. What was said is never changed.
import { looseJson } from '#lib/loose-json.js';
import type { Draft, DraftLine } from '#lib/conversations.js';
import { isDay } from '#lib/utils/day.js';

export type Read = { draft: Draft; repaired: boolean; cutOff: boolean };

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);
const plain = (key: string) => key.toLowerCase().replace(/[^a-z]/g, '');

/** The first of these names that's there, however it's written: next_step, nextStep, "Next step". */
function field(o: Obj, names: string[]): unknown {
	for (const name of names)
		for (const [k, v] of Object.entries(o)) if (plain(k) === name && v !== null) return v;
	return undefined;
}

const str = (v: unknown): string =>
	typeof v === 'string'
		? // marks ChatGPT leaves where it cites something
			v.replace(/:?contentReference\[oaicite:\d+\](\{[^}]*\})?|【[^】]*†[^】]*】/g, '').trim()
		: typeof v === 'number'
			? String(v)
			: Array.isArray(v)
				? v.map(str).filter(Boolean).join('\n')
				: '';

const TITLE = ['title', 'name', 'goal', 'project', 'projectname', 'projecttitle'];
const TEXT = [
	'text',
	'title',
	'task',
	'todo',
	'name',
	'question',
	'content',
	'body',
	'note',
	'item',
	'step',
	'label',
	'goal'
];
const STEPS = [
	'steps',
	'substeps',
	'subtasks',
	'tasks',
	'todos',
	'items',
	'children',
	'actions',
	'checklist',
	'details'
];
const DAY = ['day', 'date', 'due', 'duedate', 'deadline'];

function typeOf(v: unknown): DraftLine['type'] | null {
	const t = plain(str(v));
	if (/^(todos?|tasks?|stops?|steps?|stages?|milestones?|actions?|checklist)$/.test(t))
		return 'TODO';
	if (/^(loops?|openloops?|questions?|openquestions?|decisions?|undecided)$/.test(t)) return 'LOOP';
	if (/^(notes?|links?|summary|resources?|info)$/.test(t)) return 'NOTE';
	return null;
}

function steps(v: unknown): string[] {
	const list = typeof v === 'string' ? v.split('\n') : Array.isArray(v) ? v : [];
	return list.flatMap((s: unknown) => {
		const t = isObj(s) ? str(field(s, TEXT)) : str(s);
		return t.replace(/^\s*(?:[-*•]|\d+[.)])\s+(?:\[[ x]?\]\s*)?/i, '').trim() || [];
	});
}

function lineOf(v: unknown, fallback: DraftLine['type']): DraftLine | null {
	if (!isObj(v)) {
		const text = str(v);
		return text ? { type: fallback, text, day: '', steps: [] } : null;
	}
	const type = typeOf(field(v, ['type', 'kind'])) ?? fallback;
	let text = str(field(v, TEXT));
	// "Week 1" beside the title belongs in front of it
	const stage = str(field(v, ['stage', 'phase', 'week', 'month', 'period']));
	if (stage && !text.toLowerCase().startsWith(stage.toLowerCase()))
		text = text ? `${/^\d+$/.test(stage) ? `Stage ${stage}` : stage}: ${text}` : stage;
	const more = str(field(v, ['description', 'body', 'content']));
	if (type === 'NOTE' && more && more !== text) text = `# ${text.replace(/^#+\s*/, '')}\n${more}`;
	const day = str(field(v, DAY)).slice(0, 10);
	return text ? { type, text, day: isDay(day) ? day : '', steps: steps(field(v, STEPS)) } : null;
}

// where the lines may be, and what they are if they don't say
const LISTS: [string, DraftLine['type']][] = [
	['lines', 'TODO'],
	['items', 'TODO'],
	['stops', 'TODO'],
	['stages', 'TODO'],
	['phases', 'TODO'],
	['milestones', 'TODO'],
	['roadmap', 'TODO'],
	['plan', 'TODO'],
	['steps', 'TODO'],
	['tasks', 'TODO'],
	['todos', 'TODO'],
	['questions', 'LOOP'],
	['openquestions', 'LOOP'],
	['loops', 'LOOP'],
	['notes', 'NOTE'],
	['links', 'NOTE'],
	['resources', 'NOTE']
];

function fromObject(o: Obj, depth = 0): Draft | null {
	const lines: DraftLine[] = [];
	let found = false;
	for (const [name, type] of LISTS) {
		const list = field(o, [name]);
		if (!Array.isArray(list)) continue;
		found = true;
		lines.push(...list.flatMap((l) => lineOf(l, type) ?? []));
	}
	if (found)
		return {
			title: str(field(o, TITLE)),
			description: str(field(o, ['description', 'summary', 'about'])),
			nextStep: str(field(o, ['nextstep', 'next', 'firststep'])),
			lines
		};
	// wrapped in one more: {"roadmap": {…}}
	if (depth < 2)
		for (const v of Object.values(o)) {
			const inner = isObj(v) && fromObject(v, depth + 1);
			if (inner) return { ...inner, title: inner.title || str(field(o, TITLE)) };
		}
	return null;
}

/** Our JSON, or something close to it. Null if there's none in the text. */
export function readJsonAnswer(text: string): Read | null {
	// a word in brackets before it, or an example, isn't the answer: try each place it may start
	const starts = [...text.matchAll(/[{[]/g)].map((m) => m.index).slice(0, 12);
	let best: Read | null = null;
	for (const at of starts) {
		const json = looseJson(text.slice(at));
		if (!json) continue;
		const draft = Array.isArray(json.value)
			? json.value.some(isObj)
				? fromObject({ lines: json.value })
				: null
			: isObj(json.value)
				? fromObject(json.value)
				: null;
		if (!draft) continue;
		const read = { draft, repaired: json.repaired, cutOff: json.cutOff };
		if (draft.lines.length) return read;
		best ??= read;
	}
	return best;
}

/** A plain list instead of JSON: headings are stages, what's under them their steps. */
export function readListAnswer(text: string): Read | null {
	const lines: DraftLine[] = [];
	let title = '';
	let underHeading = false;
	let asked = false;
	for (const raw of text.replace(/\r\n?/g, '\n').split('\n')) {
		const deep = /^\s*/.exec(raw)![0].replaceAll('\t', '  ').length >= 2;
		const s = raw.trim().replace(/\*\*([^*]+)\*\*/g, '$1');
		const head = /^(#{1,6})\s+(.+)$/.exec(s);
		const bullet = /^(?:[-*•]|\d+[.)])\s+(?:\[[ x]?\]\s*)?(.+)$/i.exec(s);
		if (head) {
			if (head[1].length === 1 && !title) title = head[2];
			else {
				asked = /question|undecided|to decide/i.test(head[2]);
				underHeading = !asked;
				if (!asked) lines.push({ type: 'TODO', text: head[2], day: '', steps: [] });
			}
		} else if (bullet) {
			const last = lines.at(-1);
			if (asked) lines.push({ type: 'LOOP', text: bullet[1], day: '', steps: [] });
			else if (last && (underHeading || deep)) last.steps.push(bullet[1]);
			else lines.push({ type: 'TODO', text: bullet[1], day: '', steps: [] });
		}
	}
	const parts = lines.reduce((n, l) => n + 1 + l.steps.length, 0);
	if (parts < 2) return null;
	return { draft: { title, description: '', nextStep: '', lines }, repaired: true, cutOff: false };
}
