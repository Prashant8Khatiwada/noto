// A project, a roadmap, or one thing out of it, to take somewhere else: as JSON or as
// Markdown. Both are written from the same plain object, so they always say the same.
import type { NodeKind, RoadNode } from '#lib/outline.js';

export type CopyAs = 'md' | 'json';
export const COPY_AS: { id: CopyAs; label: string }[] = [
	{ id: 'md', label: 'Markdown' },
	{ id: 'json', label: 'JSON' }
];

/** What was said about a to-do of the project that its line on the road doesn't hold. */
export type Said = { outcome?: string; replies?: string[] };
export type PlainStep = {
	/** left out for a step, the usual thing */
	kind?: 'link' | 'question' | 'choice';
	label?: string;
	title: string;
	/** a link is never done, so it doesn't say */
	done?: boolean;
	url?: string;
	note?: string;
	steps?: PlainStep[];
} & Said;
export type PlainItem = {
	kind: 'todo' | 'question' | 'note';
	text: string;
	status?: 'open' | 'done' | 'dropped';
	day?: string;
	steps?: { text: string; done: boolean }[];
} & Said;
export type PlainRoad = { title: string; description?: string; roadmap: PlainStep[] };
export type PlainProject = {
	title: string;
	description?: string;
	category?: string;
	status: string;
	next_step?: string;
	roadmap: PlainStep[];
	todos: PlainItem[];
	questions: PlainItem[];
	notes: PlainItem[];
	decisions: { title: string; decision: string; why: string; decided: string }[];
};

/** Pictures and files get their whole address, or they would lead nowhere. */
const whole = (text: string, origin: string) =>
	text.trim().replaceAll('](/files/', `](${origin}/files/`);

const KINDS = { LINK: 'link', QUESTION: 'question', CHOICE: 'choice' } as const;
const kindOf = (kind: NodeKind) => (kind === 'STEP' ? undefined : KINDS[kind]);

/** A stop or step with everything in it. What's empty is left out. */
export function plainStep(n: RoadNode, origin: string, said?: Map<string, Said>): PlainStep {
	const kind = kindOf(n.kind);
	return {
		...(kind && { kind }),
		...(n.label && { label: n.label }),
		title: n.title,
		...(kind !== 'link' && { done: n.done }),
		...(n.url && { url: n.url }),
		...(n.note.trim() && { note: whole(n.note, origin) }),
		...said?.get(n.id),
		...(n.children.length && { steps: n.children.map((c) => plainStep(c, origin, said)) })
	};
}

export const plainRoad = (
	road: { title: string; description?: string | null; stages: RoadNode[] },
	origin: string
): PlainRoad => ({
	title: road.title,
	...(road.description && { description: road.description }),
	roadmap: road.stages.map((s) => plainStep(s, origin))
});

type Item = {
	type: 'NOTE' | 'TODO' | 'LOOP';
	status: 'OPEN' | 'DONE' | 'DROPPED' | null;
	body: string;
	day: Date | null;
	resolution: string | null;
	children: { type: string; status: string | null; body: string }[];
};
export function saidOf(i: Pick<Item, 'resolution' | 'children'>, origin: string): Said {
	const replies = i.children.filter((c) => c.type === 'NOTE').map((c) => whole(c.body, origin));
	return {
		...(i.resolution && { outcome: i.resolution }),
		...(replies.length && { replies })
	};
}
export function plainItem(i: Item, origin: string): PlainItem {
	const steps = i.children
		.filter((c) => c.type === 'TODO')
		.map((c) => ({ text: whole(c.body, origin), done: c.status === 'DONE' }));
	return {
		kind: ({ NOTE: 'note', TODO: 'todo', LOOP: 'question' } as const)[i.type],
		text: whole(i.body, origin),
		...(i.type !== 'NOTE' && {
			status: (i.status ?? 'OPEN').toLowerCase() as PlainItem['status']
		}),
		...(i.day && { day: i.day.toISOString().slice(0, 10) }),
		...saidOf(i, origin),
		...(steps.length && { steps })
	};
}

// ---- as Markdown

const indent = (text: string, by: number) =>
	text
		.split('\n')
		.map((l) => (l.trim() ? ' '.repeat(by) + l : ''))
		.join('\n');
const box = (done: boolean | undefined) => (done ? '- [x] ' : '- [ ] ');
/** A name as a link, whatever brackets are in it. */
const linked = (title: string, url?: string) =>
	url
		? `[${title.replace(/[[\]]/g, '\\$&')}](${url.replaceAll('(', '%28').replaceAll(')', '%29')})`
		: title;
const saidLines = (s: Said) => [
	...(s.outcome ? [`**Outcome:** ${s.outcome}`] : []),
	...(s.replies ?? []).map((r) => `> ${r.replaceAll('\n', '\n> ')}`)
];
/** Texts under each other, with a line between, so that none runs into the next. */
const under = (parts: (string | undefined)[], by = 0) => {
	const text = parts.filter(Boolean).join('\n\n');
	return text ? [indent(text, by)] : [];
};

function stepLines(s: PlainStep): string[] {
	const name = linked(s.label ? `${s.label}: ${s.title}` : s.title, s.url);
	return [
		`${s.kind === 'link' ? '- ' : box(s.done)}${name}${s.kind === 'choice' ? ' (pick one)' : ''}`,
		...under([s.note, ...saidLines(s)], 2),
		...(s.steps ?? []).flatMap(stepLines).map((l) => indent(l, 2))
	];
}
/** One step, as a line with a box to tick. */
export const stepMarkdown = (s: PlainStep) => stepLines(s).join('\n');

/** A stop: its name, its page, then its steps. */
export function stopMarkdown(s: PlainStep, level = 1): string {
	const name = linked(s.label ? `${s.label}: ${s.title}` : s.title, s.url);
	return [
		`${'#'.repeat(level)} ${name}${s.done ? ' (done)' : ''}`,
		...under([s.note, ...saidLines(s)]),
		...(s.steps ? [s.steps.map(stepMarkdown).join('\n')] : [])
	].join('\n\n');
}

export function itemMarkdown(i: PlainItem): string {
	const [first, ...rest] = i.text.split('\n');
	const mark = i.kind === 'todo' ? box(i.status === 'done') : '- ';
	const facts = [i.day, i.status === 'dropped' && 'dropped'].filter(Boolean).join(', ');
	return [
		`${mark}${first}${facts && ` (${facts})`}`,
		...(rest.length ? [indent(rest.join('\n'), 2)] : []),
		...(i.steps ?? []).map((s) => indent(box(s.done) + s.text.replaceAll('\n', '\n  '), 2)),
		...under(saidLines(i), 2)
	].join('\n');
}
/** A note on its own is just its text. */
export const oneItemMarkdown = (i: PlainItem) =>
	i.kind === 'note' && !i.replies ? i.text : itemMarkdown(i);

const about = (p: { title: string; description?: string }) => [
	`# ${p.title}`,
	...under([p.description])
];
export const roadMarkdown = (r: PlainRoad) =>
	[...about(r), ...r.roadmap.map((s) => stopMarkdown(s, 2))].join('\n\n');

export function projectMarkdown(p: PlainProject): string {
	const list = (title: string, items: PlainItem[]) =>
		items.length ? [`## ${title}`, items.map(itemMarkdown).join('\n')] : [];
	return [
		...about(p),
		...(p.next_step ? [`**Next step:** ${p.next_step}`] : []),
		...(p.roadmap.length ? ['## Roadmap', ...p.roadmap.map((s) => stopMarkdown(s, 3))] : []),
		...list('To-dos', p.todos),
		...list('Questions', p.questions),
		...(p.notes.length ? ['## Notes', p.notes.map(oneItemMarkdown).join('\n\n---\n\n')] : []),
		...(p.decisions.length
			? [
					'## Decisions',
					...p.decisions.map(
						(d) => `### ${d.title}\n\n${d.decision}\n\n**Why:** ${d.why}\n\nDecided ${d.decided}`
					)
				]
			: [])
	].join('\n\n');
}

/** The object as it's copied, in the form that was asked for. */
export const written = <T>(as: CopyAs, plain: T, markdown: (plain: T) => string) =>
	as === 'json' ? JSON.stringify(plain, null, 2) : markdown(plain);
