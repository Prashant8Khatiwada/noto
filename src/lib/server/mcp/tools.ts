import { z } from 'zod';
import { CATEGORIES } from '#lib/categories.js';
import type { Scope } from '#lib/connections.js';
import { saveConversationSchema, type DraftLine } from '#lib/conversations.js';
import type { ItemType } from '#lib/server/generated/prisma/client.js';
import { db } from '#lib/server/db/client.js';
import { HOUR, hit, waitMessage } from '#lib/server/rate-limit.js';
import { saveConversation } from '#lib/server/repositories/conversations.js';
import {
	carriedItems,
	dayItems,
	nextStops,
	openInThread,
	setItemStatus
} from '#lib/server/repositories/items.js';
import { projectRoad, tickRoad } from '#lib/server/repositories/roadmaps.js';
import { dayOf as todayOf, moveOn } from '#lib/server/repositories/streak.js';
import type { RoadNode } from '#lib/outline.js';
import { dateToDay, isDay } from '#lib/utils/day.js';
import { LOCKED } from '#lib/quiz.js';

// What ChatGPT, Claude and other assistants can do here, over /mcp. The chat has already
// done the thinking, so there is no AI call: a tool takes the finished plan and saves it the
// same way "Import a chat" does. Nothing here deletes, publishes or shares.

export type Who = { userId: string; origin: string };
/** Said back to the assistant, which can put it right and try again. */
export class ToolError extends Error {}

type Tool = {
	title: string;
	description: string;
	scope: Scope;
	/** calling it twice does no more than once */
	idempotent: boolean;
	input: z.ZodType;
	output: z.ZodType;
	run: (args: never, who: Who) => Promise<object>;
};
/** Ties what `run` gets to what `input` checks. */
const tool = <I extends z.ZodType, O extends z.ZodType>(
	t: Omit<Tool, 'input' | 'output' | 'run'> & {
		input: I;
		output: O;
		run: (args: z.output<I>, who: Who) => Promise<z.input<O>>;
	}
): Tool => t as unknown as Tool;

const day = z
	.string()
	.refine(isDay, 'A day looks like 2027-01-31')
	.describe('YYYY-MM-DD. Leave out unless the user named a day.');
const steps = z
	.array(z.string().trim().min(1).max(500))
	.max(30)
	.describe('Its parts, in order, in plain words');
const kinds = { TODO: 'todo', LOOP: 'question', NOTE: 'note' } as const satisfies Record<
	ItemType,
	string
>;
const kind = z.enum(['todo', 'question', 'note']);
const typeOf = { todo: 'TODO', question: 'LOOP', note: 'NOTE' } as const;

const item = z.object({
	id: z.string(),
	kind,
	text: z.string(),
	day: z.string().nullable(),
	project: z.string().nullable().describe('The slug of its project')
});
type ItemRow = {
	id: string;
	type: ItemType;
	body: string;
	day: Date | null;
	thread: { slug: string } | null;
};
const itemOut = (i: ItemRow) => ({
	id: i.id,
	kind: kinds[i.type],
	text: i.body.slice(0, 1000),
	day: i.day ? dateToDay(i.day) : null,
	project: i.thread?.slug ?? null
});

const saved = z.object({ url: z.string().describe('Where the user can see it'), saved: z.int() });

/** Where the person's day is, as they last set it for reminders. */

async function projectOf(userId: string, slug: string) {
	const row = await db.thread.findFirst({
		where: { userId, slug },
		select: { id: true, slug: true, title: true, description: true, status: true, category: true }
	});
	if (!row) throw new ToolError(`There is no project "${slug}". list_projects has their slugs.`);
	return row;
}

async function save(
	who: Who,
	data: { target: string; title: string; description?: string; category?: string },
	lines: DraftLine[],
	road: boolean
) {
	const limit = await hit(`conversation:${who.userId}`, 60, HOUR);
	if (!limit.ok) throw new ToolError(`Too many saves. ${waitMessage(limit.retryAfter)}`);
	const { target, title, description = '', category } = data;
	const parsed = saveConversationSchema.safeParse({
		target,
		draft: { title, description, nextStep: '', lines },
		category,
		road,
		conversation: ''
	});
	if (!parsed.success) throw new ToolError(parsed.error.issues[0].message);
	const result = await saveConversation(who.userId, parsed.data, await todayOf(who.userId));
	if (!result.ok) throw new ToolError(result.error);
	return result.slug;
}

const line = (type: ItemType, text: string, at = '', parts: string[] = []): DraftLine => ({
	type,
	text,
	day: at,
	steps: parts
});

export const tools: Record<string, Tool> = {
	list_projects: tool({
		title: 'List projects',
		description:
			'Lists the user’s Sketchroad projects, most recently used first, with how far along the roadmap of each one is.',
		scope: 'read',
		idempotent: true,
		input: z.object({}),
		output: z.object({
			projects: z.array(
				z.object({
					slug: z.string(),
					title: z.string(),
					description: z.string(),
					status: z.enum(['active', 'paused', 'completed', 'archived']),
					has_roadmap: z.boolean(),
					open_items: z.int(),
					url: z.string()
				})
			)
		}),
		run: async (_, who) => {
			const rows = await db.thread.findMany({
				where: { userId: who.userId, status: { not: 'ARCHIVED' } },
				orderBy: { lastActivityAt: 'desc' },
				take: 100,
				select: {
					slug: true,
					title: true,
					description: true,
					status: true,
					roadmap: { select: { id: true } },
					_count: {
						select: {
							items: { where: { parentId: null, status: 'OPEN', type: { in: ['TODO', 'LOOP'] } } }
						}
					}
				}
			});
			return {
				projects: rows.map((t) => ({
					slug: t.slug,
					title: t.title,
					description: t.description ?? '',
					status: t.status.toLowerCase() as 'active',
					has_roadmap: !!t.roadmap,
					open_items: t._count.items,
					url: `${who.origin}/projects/${t.slug}`
				}))
			};
		}
	}),

	get_project: tool({
		title: 'Open a project',
		description:
			'Shows one Sketchroad project: the stops of its roadmap in order, with what is done, and its other open to-dos and questions.',
		scope: 'read',
		idempotent: true,
		input: z.object({ project: z.string().describe('The slug of the project') }),
		output: z.object({
			title: z.string(),
			description: z.string(),
			roadmap: z.array(
				z.object({
					id: z.string().nullable().describe('For finish_item; null if it can’t be finished there'),
					text: z.string(),
					done: z.boolean(),
					steps: z.array(
						z.object({ id: z.string().nullable(), text: z.string(), done: z.boolean() })
					)
				})
			),
			other_open_items: z.array(z.object({ id: z.string(), kind, text: z.string() })),
			url: z.string()
		}),
		run: async ({ project }, who) => {
			const p = await projectOf(who.userId, project);
			const [road, open] = await Promise.all([
				projectRoad(who.userId, p.id),
				openInThread(who.userId, p.id)
			]);
			const stop = (n: RoadNode) => ({
				id: n.item?.id ?? null,
				text: n.label ? `${n.label}: ${n.title}` : n.title,
				done: n.done
			});
			const lines = (ns: RoadNode[]) => ns.filter((n) => n.kind !== 'LINK');
			const stages = lines(road?.stages ?? []);
			const onRoad = new Set(
				stages.flatMap((s) => [s.item?.id, ...s.children.map((c) => c.item?.id)])
			);
			return {
				title: p.title,
				description: p.description ?? '',
				roadmap: stages.map((s) => ({ ...stop(s), steps: lines(s.children).map(stop) })),
				other_open_items: open
					.filter((i) => !onRoad.has(i.id))
					.slice(0, 200)
					.map((i) => ({ id: i.id, kind: kinds[i.type], text: i.body.slice(0, 1000) })),
				url: `${who.origin}/projects/${p.slug}`
			};
		}
	}),

	whats_next: tool({
		title: 'What’s next',
		description:
			'Shows what is on the user’s Sketchroad day today, what is left from earlier days, and the next stop of each active roadmap.',
		scope: 'read',
		idempotent: true,
		input: z.object({}),
		output: z.object({
			today: z.string(),
			on_today: z.array(item),
			left_from_before: z.array(item),
			next_stops: z.array(item)
		}),
		run: async (_, who) => {
			const today = await todayOf(who.userId);
			const [on, before, stops] = await Promise.all([
				dayItems(who.userId, today),
				carriedItems(who.userId, today),
				nextStops(who.userId, 10)
			]);
			const listed = new Set([...on, ...before].map((i) => i.id));
			return {
				today,
				on_today: on.filter((i) => i.status === 'OPEN').map(itemOut),
				left_from_before: before.map(itemOut),
				next_stops: stops.filter((i) => !listed.has(i.id)).map(itemOut)
			};
		}
	}),

	save_roadmap: tool({
		title: 'Save a roadmap',
		description:
			'Saves a plan from this chat to Sketchroad as a new project with a roadmap: stops in the order they are done, each with its steps. For to-dos, questions or notes that are not a plan in order, save_items fits better.',
		scope: 'write',
		idempotent: false,
		input: z.object({
			title: z.string().trim().min(1).max(120).describe('The goal, as a short name'),
			description: z.string().trim().max(500).optional().describe('One or two sentences'),
			category: z
				.enum(CATEGORIES.map((c) => c.id))
				.optional()
				.describe('What it is about, if one fits'),
			stops: z
				.array(
					z.object({
						title: z
							.string()
							.trim()
							.min(1)
							.max(200)
							.describe(
								'What is reached here. If the plan names its stages, start with that name and a colon: "Week 1: The basics".'
							),
						steps: steps.optional(),
						day: day.optional()
					})
				)
				.min(1)
				.max(50)
				.describe('Usually 4 to 15'),
			questions: z
				.array(z.string().trim().min(1).max(500))
				.max(20)
				.optional()
				.describe('What the user still has to decide or find out')
		}),
		output: saved,
		run: async ({ title, description, category, stops, questions = [] }, who) => {
			const lines = [
				...stops.map((s) => line('TODO', s.title, s.day, s.steps)),
				...questions.map((q) => line('LOOP', q))
			];
			const slug = await save(who, { target: 'new', title, description, category }, lines, true);
			return { url: `${who.origin}/projects/${slug}?view=roadmap`, saved: lines.length };
		}
	}),

	save_items: tool({
		title: 'Save to-dos, questions and notes',
		description:
			'Adds to-dos, open questions and notes from this chat to Sketchroad: to a project the user already has, to a new one, or to none.',
		scope: 'write',
		idempotent: false,
		input: z.object({
			project: z.string().optional().describe('The slug of a project there is already'),
			new_project: z.string().trim().min(1).max(120).optional().describe('A name for a new one'),
			items: z
				.array(
					z.object({
						kind: kind.describe('todo: to do. question: undecided. note: worth keeping.'),
						text: z
							.string()
							.trim()
							.min(1)
							.max(20_000)
							.describe('A note may use Markdown and starts with a "# Title" line'),
						day: day.optional(),
						steps: steps.optional().describe('Only for a todo')
					})
				)
				.min(1)
				.max(90)
		}),
		output: saved,
		run: async ({ project, new_project, items }, who) => {
			if (project && new_project)
				throw new ToolError('Give either project or new_project, not both.');
			const target = project ? (await projectOf(who.userId, project)).id : new_project ? 'new' : '';
			const lines = items.map((i) => line(typeOf[i.kind], i.text, i.day, i.steps));
			const slug = await save(who, { target, title: new_project ?? '' }, lines, false);
			const at = slug
				? `/projects/${slug}`
				: items.some((i) => i.kind !== 'note')
					? '/open-loops'
					: '/knowledge';
			return { url: who.origin + at, saved: lines.length };
		}
	}),

	finish_item: tool({
		title: 'Tick something off',
		description:
			'Marks a to-do, a stop or step of a roadmap, or a question in Sketchroad as done, or opens it again. Finishing a stop finishes its steps too. A question needs its answer.',
		scope: 'write',
		idempotent: true,
		input: z.object({
			id: z.uuid().describe('The id from get_project or whats_next'),
			done: z.boolean().default(true).describe('false opens it again'),
			answer: z.string().trim().max(2000).optional().describe('For a question: what was decided')
		}),
		output: z.object({ id: z.string(), text: z.string(), done: z.boolean() }),
		run: async ({ id, done, answer }, { userId }) => {
			const row = await db.item.findFirst({
				where: { id, userId, type: { not: 'NOTE' } },
				select: { body: true, type: true, node: { select: { id: true, roadmapId: true } } }
			});
			if (!row) throw new ToolError('There is no to-do or question with this id.');
			const result =
				row.node && row.type === 'TODO'
					? await tickRoad(userId, row.node.roadmapId, row.node.id, done)
					: await setItemStatus(userId, id, done ? 'DONE' : 'OPEN', answer || null);
			if (result === 'ok' && done && row.node) await moveOn(userId, await todayOf(userId));
			if (result === 'unanswered' || result === 'question')
				throw new ToolError('A question is finished with its answer: send it as answer.');
			if (result === 'locked')
				throw new ToolError(`${LOCKED} They answer it themselves, on the roadmap in Sketchroad.`);
			if (result === 'missing') throw new ToolError('It isn’t there any more.');
			return { id, text: row.body.slice(0, 1000), done };
		}
	})
};

const shape = (schema: z.ZodType, io: 'input' | 'output') => {
	const made = z.toJSONSchema(schema, { io, unrepresentable: 'any' });
	delete made.$schema;
	return made;
};

/** As tools/list gives them. */
export const toolList = Object.entries(tools).map(([name, t]) => {
	const securitySchemes = [{ type: 'oauth2', scopes: [t.scope] }];
	return {
		name,
		title: t.title,
		description: t.description,
		inputSchema: shape(t.input, 'input'),
		outputSchema: shape(t.output, 'output'),
		annotations: {
			title: t.title,
			readOnlyHint: t.scope === 'read',
			destructiveHint: false,
			idempotentHint: t.idempotent,
			openWorldHint: false
		},
		securitySchemes,
		_meta: { securitySchemes }
	};
});
