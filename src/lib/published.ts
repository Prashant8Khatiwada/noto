// A roadmap as an article anyone can read. A page holds only what is shown on it:
// no ids, no progress, and nothing its owner didn't choose.
import { z } from 'zod';
import { splitNote } from '#lib/reference.js';
import { stopName } from '#lib/roadmap.js';
import { MAX_STOPS } from '#lib/schemas/roadmap.js';

export const roadPageSchema = z.object({
	title: z.string(),
	author: z.string(),
	intro: z.string(),
	stops: z.array(
		z.object({
			phase: z.string(),
			title: z.string(),
			day: z.string().nullable(),
			note: z.string(),
			steps: z.array(z.string()),
			links: z.array(z.object({ label: z.string(), url: z.string() }))
		})
	),
	notes: z.array(z.string()),
	decisions: z.array(z.object({ title: z.string(), decision: z.string(), reasoning: z.string() }))
});
export type RoadPage = z.infer<typeof roadPageSchema>;

/** What the owner ticked and wrote on the publish page. */
export const choicesSchema = z.object({
	title: z.string().trim().min(1, 'Give it a title').max(120),
	author: z.string().trim().min(1, 'Choose the name readers will see').max(60),
	intro: z.string().trim().max(8000, 'The introduction is too long'),
	dates: z.boolean(),
	stops: z
		.array(
			z.object({
				id: z.uuid(),
				on: z.boolean(),
				steps: z.boolean(),
				note: z.string().trim().max(3000, 'One of the notes is too long')
			})
		)
		.max(MAX_STOPS),
	notes: z.array(z.uuid()).max(200),
	decisions: z.array(z.uuid()).max(100)
});
export type Choices = z.infer<typeof choicesSchema>;

/** The links in a line, by the words they're on. */
export function linksIn(line: string): { label: string; url: string }[] {
	const found = line.matchAll(
		/\[([^\]\n]+)\]\((https?:\/\/[^)\s]+)\)|(https?:\/\/[^\s<>"']+[^\s<>"'.,;:!?)\]])/gi
	);
	return [...found].map((m) => ({
		label: m[1] ?? m[3].replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, ''),
		url: m[2] ?? m[3]
	}));
}

const untagged = (s: string) => s.replace(/(^|\s)\+[a-z][a-z0-9-]{0,39}(?![\w+])/gi, '').trim();

type Line = { id: string; body: string };
type Material = {
	stops: (Line & { day: string | null; steps: string[] })[];
	notes: Line[];
	decisions: { id: string; title: string; decision: string; reasoning: string }[];
};

/** The page as it will be read, from what the project holds and what was chosen. */
export function makePage(from: Material, choices: Choices): RoadPage {
	const chosen = new Map(choices.stops.map((s) => [s.id, s]));
	return {
		title: choices.title,
		author: choices.author,
		intro: choices.intro,
		stops: from.stops.flatMap((s) => {
			const c = chosen.get(s.id);
			// a stop added since is not public until its owner has seen it here
			if (!c?.on) return [];
			const line = s.body.split('\n').find((l) => l.trim()) ?? '';
			const { phase, title } = stopName(line.replace(/(?<!\()https?:\/\/\S+/g, ''));
			const links = linksIn(line);
			return {
				phase,
				title: title || links[0]?.label || 'Stop',
				day: choices.dates ? s.day : null,
				note: c.note,
				steps: c.steps ? s.steps.map((t) => untagged(t.split('\n')[0])).filter(Boolean) : [],
				links
			};
		}),
		notes: from.notes
			.filter((n) => choices.notes.includes(n.id))
			.map((n) => {
				const { title, text } = splitNote(n.body);
				return title ? `# ${title}\n${text}`.trim() : untagged(text);
			})
			.filter(Boolean),
		decisions: from.decisions
			.filter((d) => choices.decisions.includes(d.id))
			.map(({ title, decision, reasoning }) => ({ title, decision, reasoning }))
	};
}

// ---- reading one: what a reader ticked, by names that survive a new version

/** A short name for a text (not a secret, only shorter). */
function short(text: string): string {
	let h = 5381;
	for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
	return h.toString(36);
}
export type ReaderStop = { key: string; steps: string[] };
/** The key of every stop and step. The same words twice get a number. */
export function readerKeys(page: Pick<RoadPage, 'stops'>): ReaderStop[] {
	const seen = new Map<string, number>();
	const once = (key: string) => {
		const n = (seen.get(key) ?? 0) + 1;
		seen.set(key, n);
		return n === 1 ? key : `${key}.${n}`;
	};
	return page.stops.map((s) => ({
		key: once(short(s.title)),
		steps: s.steps.map((t) => once(short(`${s.title}\n${t}`)))
	}));
}
/** What can be ticked in a stop: its steps, or the stop itself if it has none. */
export const tickable = (s: ReaderStop) => (s.steps.length ? s.steps : [s.key]);
/** The ticked keys as they were stored or sent; anything else is dropped. */
export const readTicks = (value: unknown): string[] =>
	z
		.array(z.string().regex(/^[a-z0-9.]{1,16}$/))
		.max(2000)
		.catch([])
		.parse(value);
