import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { parseCapture, wholeNote, tagsOf } from '#lib/capture/parse.js';
import { joinNote } from '#lib/reference.js';
import {
	addStepSchema,
	attachSchema,
	captureSchema,
	closesSchema,
	convertSchema,
	editSchema,
	fileSchema,
	idSchema,
	moveSchema,
	replySchema,
	saveNoteSchema,
	roadSchema,
	stickySchema,
	statusSchema
} from '#lib/schemas/item.js';
import { decisionInputSchema } from '#lib/schemas/decision.js';
import { createDecision } from '#lib/server/repositories/decisions.js';
import { formValues } from '#lib/utils/form.js';
import {
	addReply,
	addStep,
	captureItems,
	convertNote,
	deleteItem,
	editItem,
	fileItem,
	moveItem,
	saveSticky,
	setOnRoad,
	updateNote
} from '#lib/server/repositories/items.js';
import { LOCKED } from '#lib/quiz.js';
import { attachNote } from '#lib/server/repositories/reading.js';
import { userToday } from '#lib/server/user-day.js';
import { setStatus } from '#lib/server/repositories/streak.js';
import type { Actions, PageServerLoad } from './$types';

// Every change to an item posts here, from whichever page it's shown on
// (<form action="/items?/status">). There's nothing to see at /items itself.
export const load: PageServerLoad = () => redirect(303, '/today');

// Layout loads don't run for form actions, so every action checks auth itself
function requireUser(locals: App.Locals) {
	if (!locals.user) redirect(303, '/login');
	return locals.user;
}

async function parse<T extends z.ZodType>(schema: T, request: Request) {
	return schema.safeParse(Object.fromEntries(await request.formData()));
}

const firstError = (e: z.ZodError) => e.issues[0]?.message ?? 'Invalid input';

export const actions = {
	capture: async ({ request, locals, cookies }) => {
		const user = requireUser(locals);
		const parsed = await parse(captureSchema, request);
		if (!parsed.success) return fail(400, { captureError: firstError(parsed.error) });

		const today = userToday(cookies);
		const result = await captureItems(
			user.id,
			parsed.data.whole ? wholeNote(parsed.data.text) : parseCapture(parsed.data.text, today),
			today,
			parsed.data.threadId,
			parsed.data.day
		);
		if (!result.ok) return fail(400, { captureError: result.error });
		return { captured: result.count, projects: result.projects };
	},

	status: async ({ request, locals, cookies }) => {
		const user = requireUser(locals);
		const parsed = await parse(statusSchema, request);
		if (!parsed.success) return fail(400, { itemError: firstError(parsed.error) });
		const { id, status, resolution } = parsed.data;
		const today = userToday(cookies);
		const { result, reached } = await setStatus(user.id, id, status, resolution, today);
		if (result === 'unanswered') return fail(400, { itemError: 'Write the answer first' });
		if (result === 'locked') return fail(409, { itemError: LOCKED });
		if (result === 'missing') return fail(404, { itemError: 'Item not found' });
		return { reached };
	},

	move: async ({ request, locals }) => {
		const user = requireUser(locals);
		const parsed = await parse(moveSchema, request);
		if (!parsed.success) return fail(400, { itemError: firstError(parsed.error) });
		if (!(await moveItem(user.id, parsed.data.id, parsed.data.day))) {
			return fail(404, { itemError: 'Item not found' });
		}
	},

	addStep: async ({ request, locals }) => {
		const user = requireUser(locals);
		const parsed = await parse(addStepSchema, request);
		if (!parsed.success) return fail(400, { itemError: firstError(parsed.error) });
		if (!(await addStep(user.id, parsed.data.parentId, parsed.data.body))) {
			return fail(404, { itemError: 'To-do not found' });
		}
	},

	reply: async ({ request, locals, cookies }) => {
		const user = requireUser(locals);
		const parsed = await parse(replySchema, request);
		if (!parsed.success) return fail(400, { itemError: firstError(parsed.error) });
		const { parentId, body } = parsed.data;
		if (!(await addReply(user.id, parentId, body, userToday(cookies)))) {
			return fail(404, { itemError: 'Item not found' });
		}
	},

	/** A reference note from its form: a new one, or changes to an existing one. */
	saveNote: async ({ request, locals, cookies }) => {
		const user = requireUser(locals);
		const parsed = await parse(saveNoteSchema, request);
		if (!parsed.success) return fail(400, { itemError: firstError(parsed.error) });
		const { id, threadId, node, ...parts } = parsed.data;
		const body = joinNote(parts);
		if (id) {
			if (!(await updateNote(user.id, id, body))) return fail(404, { itemError: 'Note not found' });
			return;
		}
		// usually no day: it's to look up, not something that happened today
		const note = { type: 'NOTE' as const, body, project: null, day: null, steps: [] };
		const result = await captureItems(
			user.id,
			[{ ...note, tags: tagsOf(body) }],
			userToday(cookies),
			threadId ?? undefined
		);
		if (!result.ok) return fail(400, { itemError: result.error });
		if (node && !(await attachNote(user.id, result.ids[0], node, true)))
			return fail(404, { itemError: 'The note is saved, but that step is gone' });
	},

	/** A note on a step of a road, to be read there; or off it again. */
	attach: async ({ request, locals }) => {
		const user = requireUser(locals);
		const parsed = await parse(attachSchema, request);
		if (!parsed.success) return fail(400, { itemError: firstError(parsed.error) });
		const { id, node, on } = parsed.data;
		if (!(await attachNote(user.id, id, node, on === '1')))
			return fail(404, { itemError: 'That note or step is gone' });
	},

	/** On or off the project's roadmap. */
	road: async ({ request, locals }) => {
		const user = requireUser(locals);
		const parsed = await parse(roadSchema, request);
		if (!parsed.success) return fail(400, { itemError: firstError(parsed.error) });
		const done = await setOnRoad(user.id, parsed.data.id, parsed.data.on === '1');
		if (done === 'full') return fail(400, { itemError: 'The roadmap is full' });
		if (done === 'missing') return fail(404, { itemError: 'To-do not found' });
	},
	/** A sticky note: new, or its text or colour changed. */
	sticky: async ({ request, locals, cookies }) => {
		const user = requireUser(locals);
		const parsed = await parse(stickySchema, request);
		if (!parsed.success) return fail(400, { itemError: firstError(parsed.error) });
		const id = await saveSticky(user.id, parsed.data, userToday(cookies));
		if (!id) return fail(404, { itemError: 'Note not found' });
		return { id };
	},

	convert: async ({ request, locals }) => {
		const user = requireUser(locals);
		const parsed = await parse(convertSchema, request);
		if (!parsed.success) return fail(400, { itemError: firstError(parsed.error) });
		if (!(await convertNote(user.id, parsed.data.id, parsed.data.type))) {
			return fail(404, { itemError: 'Only notes can be turned into a to-do or question' });
		}
	},

	/** Records a decision, optionally closing the open loops it settles. */
	decide: async ({ request, locals }) => {
		const user = requireUser(locals);
		const fd = await request.formData();
		const parsed = decisionInputSchema.safeParse(formValues(fd));
		if (!parsed.success) {
			return fail(400, {
				itemError: firstError(parsed.error),
				decisionErrors: z.flattenError(parsed.error).fieldErrors
			});
		}
		const closes = closesSchema.safeParse(fd.getAll('closes'));
		if (!closes.success) return fail(400, { itemError: 'Invalid open loops' });
		const decision = await createDecision(user.id, parsed.data, closes.data);
		if (!decision) return fail(404, { itemError: 'Project not found' });
		return { decisionId: decision.id, closed: decision.closed };
	},

	file: async ({ request, locals }) => {
		const user = requireUser(locals);
		const parsed = await parse(fileSchema, request);
		if (!parsed.success) return fail(400, { itemError: firstError(parsed.error) });
		if (!(await fileItem(user.id, parsed.data.id, parsed.data.threadId))) {
			return fail(404, { itemError: 'Item or project not found' });
		}
	},

	edit: async ({ request, locals }) => {
		const user = requireUser(locals);
		const parsed = await parse(editSchema, request);
		if (!parsed.success) return fail(400, { itemError: firstError(parsed.error) });
		if (!(await editItem(user.id, parsed.data.id, parsed.data.body))) {
			return fail(404, { itemError: 'Item not found' });
		}
	},

	delete: async ({ request, locals }) => {
		const user = requireUser(locals);
		const parsed = await parse(idSchema, request);
		if (!parsed.success) return fail(400, { itemError: firstError(parsed.error) });
		if (!(await deleteItem(user.id, parsed.data.id))) {
			return fail(404, { itemError: 'Item not found' });
		}
	}
} satisfies Actions;
