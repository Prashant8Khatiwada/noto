// The words of the activity log: what someone did, said the same wherever it was done.

export const WHAT = {
	project: 'Projects',
	roadmap: 'Roadmaps',
	todo: 'To-dos',
	question: 'Questions',
	note: 'Notes',
	decision: 'Decisions',
	journal: 'Journal'
} as const;
export type What = keyof typeof WHAT;
export const isWhat = (v: unknown): v is What => typeof v === 'string' && Object.hasOwn(WHAT, v);

const line = {
	created: 'Wrote down',
	many: 'Wrote down',
	moved: 'Planned',
	filed: 'Filed',
	edited: 'Changed',
	replied: 'Replied to',
	deleted: 'Deleted'
};
const closing = { ...line, dropped: 'Dropped', reopened: 'Reopened' };

/** What comes before the title: "Finished" + "Book a van" */
export const DID = {
	project: {
		created: 'Started the project',
		renamed: 'Renamed a project to',
		edited: 'Described the project',
		next: 'Set the next step:',
		archived: 'Archived the project',
		restored: 'Brought back the project',
		deleted: 'Deleted the project',
		revived: 'Made it a project again:',
		shared: 'Turned on the link to',
		unshared: 'Turned off the link to',
		invited: 'Invited someone to'
	},
	roadmap: {
		created: 'Drew the roadmap',
		edited: 'Changed the roadmap',
		deleted: 'Deleted the roadmap',
		ticked: 'Ticked off',
		unticked: 'Unticked',
		answered: 'Answered the quiz at',
		steps: 'Added steps to',
		on: 'Put on the roadmap:',
		off: 'Took off the roadmap:',
		dropped: 'Deleted from the roadmap:',
		published: 'Published the roadmap',
		unpublished: 'Took back the published roadmap',
		opened: 'Invited others along',
		closed: 'Closed the invitation to',
		joined: 'Came along on',
		left: 'Left the road'
	},
	todo: { ...closing, done: 'Finished', step: 'Added a step to' },
	question: { ...closing, created: 'Asked', done: 'Answered' },
	note: { ...line, edited: 'Changed the note', turned: 'Turned a note into a to-do or question:' },
	decision: {
		created: 'Decided',
		edited: 'Changed the decision',
		outcome: 'Wrote how it turned out:',
		reversed: 'Reversed the decision',
		replaced: 'Replaced the decision'
	},
	journal: {
		created: 'Wrote in the journal:',
		edited: 'Changed the journal page',
		deleted: 'Deleted the journal page'
	}
} as const satisfies Record<What, Record<string, string>>;

/** One entry, with only the words that exist for that kind of thing. */
export type Did = { [W in What]: { what: W; did: keyof (typeof DID)[W] } }[What];

export const saidOf = (what: string, did: string) =>
	(DID as Record<string, Record<string, string>>)[what]?.[did] ?? 'Changed';

// ---- a day, put in order

export const BY = { project: 'project', kind: 'kind', time: 'time' } as const;
export type By = keyof typeof BY;
export const isBy = (v: unknown): v is By => typeof v === 'string' && Object.hasOwn(BY, v);

type Line = { what: string; did: string; title: string; place: string };
const FLIPS = ['ticked', 'unticked', 'done', 'reopened'];
const FINISHED = ['ticked', 'done', 'answered'];
const NEW = ['created', 'many', 'steps', 'step', 'on'];

/** Newest first. Ticking the same thing on and off is one line: how it ended, and how often. */
export function condensed<T extends Line>(entries: T[]): (T & { times: number })[] {
	const out: (T & { times: number })[] = [];
	for (const e of entries) {
		const same = FLIPS.includes(e.did)
			? out.find((o) => FLIPS.includes(o.did) && o.title === e.title && o.place === e.place)
			: undefined;
		if (same) same.times++;
		else out.push({ ...e, times: 1 });
	}
	return out;
}

/** The entries of a day under what they belong to, in the order of their latest. */
export function grouped<T extends Line>(entries: T[], by: Exclude<By, 'time'>) {
	const name = (e: T) =>
		by === 'kind'
			? isWhat(e.what)
				? WHAT[e.what]
				: 'Other'
			: e.place || (e.what === 'project' ? e.title : 'Not in a project');
	return [...Map.groupBy(entries, name)].map(([name, entries]) => ({ name, entries }));
}

/** "3 finished, 1 new, 2 changes" */
export function summed(entries: Line[]): string {
	const finished = entries.filter((e) => FINISHED.includes(e.did)).length;
	const fresh = entries.filter((e) => NEW.includes(e.did)).length;
	const rest = entries.length - finished - fresh;
	return [
		finished && `${finished} finished`,
		fresh && `${fresh} new`,
		rest && `${rest} ${rest === 1 ? 'change' : 'changes'}`
	]
		.filter(Boolean)
		.join(', ');
}

/** What an entry calls a text: its first line, without what only lays it out. */
export function nameOf(body: string) {
	const lines = body
		.split('\n')
		.map((l) =>
			l
				.replace(/!\[[^\]\n]*\]\([^)\n]*\)/g, '')
				.replace(/\[([^\]\n]*)\]\([^)\n]*\)/g, '$1')
				.replace(/^\s*(#{1,6}|>|[-*])\s+/, '')
				.replace(/[*`]/g, '')
				.trim()
		)
		.filter(Boolean);
	const first = lines[0] ?? (body.includes('](/files/') ? 'A picture' : 'Untitled');
	return first.length > 140 ? `${first.slice(0, 139).trimEnd()}…` : first;
}

// ---- deleting a project

export const KEEP = ['roadmap', 'notes', 'decisions', 'todos'] as const;
export type Keep = (typeof KEEP)[number];
/** What a project holds, to choose from when it's deleted. */
export type Contents = {
	/** it's only a roadmap: its project was deleted before */
	roadOnly: boolean;
	road: boolean;
	published: boolean;
	notes: number;
	decisions: number;
	/** to-dos and questions that aren't on the road */
	todos: number;
	/** those on it that something was done with: they can stay without it */
	roadTodos: number;
};

const some = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** "3 notes and 1 decision" */
export function listed(c: Pick<Contents, 'notes' | 'decisions' | 'todos'> & { road?: boolean }) {
	const parts = [
		...(c.road ? ['the roadmap'] : []),
		...(c.notes ? [some(c.notes, 'note')] : []),
		...(c.decisions ? [some(c.decisions, 'decision')] : []),
		...(c.todos ? [some(c.todos, 'to-do or question', 'to-dos and questions')] : [])
	];
	return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0];
}
