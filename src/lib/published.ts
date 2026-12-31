// A roadmap as an article anyone can read. A page holds only what is shown on it:
// no ids, no progress, and nothing its owner didn't choose.
import { z } from 'zod';
import { categorySchema } from '#lib/categories.js';
import { MAX_DOC } from '#lib/docs.js';
import { splitNote } from '#lib/reference.js';
import type { NodeKind } from '#lib/outline.js';
import { quizSchema, type Question } from '#lib/quiz.js';
import { MAX_STOPS } from '#lib/schemas/roadmap.js';

export const roadPageSchema = z.object({
	title: z.string(),
	author: z.string(),
	intro: z.string(),
	/** what it's about, if its author said */
	category: z.string().optional(),
	stops: z.array(
		z.object({
			phase: z.string(),
			title: z.string(),
			/** drawn in its ring instead of a number */
			icon: z.string().optional(),
			day: z.string().nullable(),
			note: z.string(),
			steps: z.array(z.string()),
			/** the same steps, one by one: left out if all are plain ones */
			more: z
				.array(
					z.object({
						level: z.number(),
						kind: z.enum(['STEP', 'QUESTION', 'CHOICE']),
						note: z.string()
					})
				)
				.optional(),
			links: z.array(z.object({ label: z.string(), url: z.string(), note: z.string().optional() })),
			/** what's asked at the end of it. Readers are only told how much: see forReaders() */
			quiz: z.object({ must: z.boolean(), questions: quizSchema }).optional()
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
	category: categorySchema,
	dates: z.boolean(),
	stops: z
		.array(
			z.object({
				id: z.uuid(),
				on: z.boolean(),
				steps: z.boolean(),
				quiz: z.boolean().optional(),
				/** null: what's on its page on the road */
				note: z.string().trim().max(MAX_DOC, 'One of the notes is too long').nullable()
			})
		)
		.max(MAX_STOPS),
	notes: z.array(z.uuid()).max(200),
	decisions: z.array(z.uuid()).max(100),
	/** can be found in Explore, not only by its link */
	listed: z.boolean().optional()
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
	/** the road as it's drawn */
	stops: {
		id: string;
		label: string;
		title: string;
		icon: string;
		day: string | null;
		note: string;
		parts: { level: number; kind: NodeKind; title: string; url: string; note: string }[];
		quiz?: { must: boolean; questions: Question[] };
	}[];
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
		...(choices.category && { category: choices.category }),
		stops: from.stops.flatMap((s) => {
			const c = chosen.get(s.id);
			// a stop added since is not public until its owner has seen it here
			if (!c?.on) return [];
			const steps = c.steps ? s.parts.filter((p) => p.kind !== 'LINK') : [];
			const plain = steps.every((p) => p.level === 1 && p.kind === 'STEP' && !p.note);
			return {
				phase: s.label,
				title: untagged(s.title) || 'Stop',
				...(s.icon && { icon: s.icon }),
				day: choices.dates ? s.day : null,
				note: c.note ?? s.note,
				steps: steps.map((p) => {
					const title = untagged(p.title).replace(/[[\]]/g, '') || 'Step';
					return p.url ? `[${title}](${p.url})` : title;
				}),
				...(!plain && {
					more: steps.map((p) => ({
						level: p.level,
						kind: p.kind as 'STEP' | 'QUESTION' | 'CHOICE',
						note: p.note
					}))
				}),
				links: s.parts
					.filter((p) => p.kind === 'LINK')
					.map((p) => ({ label: p.title, url: p.url, ...(p.note && { note: p.note }) })),
				...(s.quiz && c.quiz !== false && { quiz: s.quiz })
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

/** How much is asked at each stop, and nothing of the answers: for anyone reading the page. */
export const forReaders = (page: RoadPage) => ({
	...page,
	stops: page.stops.map(({ quiz, ...s }) => ({
		...s,
		asks: quiz && { must: quiz.must, count: quiz.questions.length }
	}))
});
/** The page as it's sent to a reader. */
export type ReadPage = ReturnType<typeof forReaders>;

// ---- reading one: what a reader ticked, by names that survive a new version

/** A short name for a text (not a secret, only shorter). */
function short(text: string): string {
	let h = 5381;
	for (let i = 0; i < text.length; i++) h = ((h * 33) ^ text.charCodeAt(i)) >>> 0;
	return h.toString(36);
}
/** Whether a step is one of the things to pick from in the choice above it. */
export function isOption(s: Pick<RoadPage['stops'][number], 'more'>, i: number): boolean {
	if (!s.more || s.more[i]?.level !== 2) return false;
	let up = i - 1;
	while (up >= 0 && s.more[up].level === 2) up--;
	return s.more[up]?.kind === 'CHOICE';
}
export type ReaderStop = {
	key: string;
	steps: string[];
	/** the steps that can be ticked: of a "pick one", only the choice as a whole */
	ticks: string[];
};
/** The key of every stop and step. The same words twice get a number. */
export function readerKeys(page: {
	stops: Pick<RoadPage['stops'][number], 'title' | 'steps' | 'more'>[];
}): ReaderStop[] {
	const seen = new Map<string, number>();
	const once = (key: string) => {
		const n = (seen.get(key) ?? 0) + 1;
		seen.set(key, n);
		return n === 1 ? key : `${key}.${n}`;
	};
	return page.stops.map((s) => {
		const key = once(short(s.title));
		const steps = s.steps.map((t) => once(short(`${s.title}\n${t}`)));
		return { key, steps, ticks: steps.filter((_, i) => !isOption(s, i)) };
	});
}
/** What can be ticked in a stop: its steps, or the stop itself if it has none. */
export const tickable = (s: ReaderStop) => (s.ticks.length ? s.ticks : [s.key]);
/** The ticked keys as they were stored or sent; anything else is dropped. */
export const readTicks = (value: unknown): string[] =>
	z
		.array(z.string().regex(/^[a-z0-9.]{1,16}$/))
		.max(2000)
		.catch([])
		.parse(value);

/** Names only Sketchroad's own account may publish under: "Sketchroad", "The Sketchroad Team", "S k e t c h r o a d". */
export const isOurName = (name: string) =>
	/^(the)?sketchroad(app|team|official|hq|com)*$/.test(
		name
			.normalize('NFKD')
			.toLowerCase()
			.replace(/[^\p{L}\p{N}]/gu, '')
	);

/** What can be wrong with a published roadmap. */
export const REPORT_REASONS = [
	'Spam or advertising',
	'Harmful or hateful',
	'Someone’s private details',
	'Copied without asking'
] as const;
