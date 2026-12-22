import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { parseCapture } from '#lib/capture/parse.js';
import {
	addStepSchema,
	captureSchema,
	fileSchema,
	idSchema,
	moveSchema,
	statusSchema
} from '#lib/schemas/item.js';
import {
	addStep,
	captureItems,
	deleteItem,
	fileItem,
	moveItem,
	setItemStatus
} from '#lib/server/repositories/items.js';
import { userToday } from '#lib/server/user-day.js';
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
			parseCapture(parsed.data.text, today),
			today,
			parsed.data.threadId,
			parsed.data.day
		);
		if (!result.ok) return fail(400, { captureError: result.error });
		return { captured: result.count, projects: result.projects };
	},

	status: async ({ request, locals }) => {
		const user = requireUser(locals);
		const parsed = await parse(statusSchema, request);
		if (!parsed.success) return fail(400, { itemError: firstError(parsed.error) });
		const { id, status, resolution } = parsed.data;
		if (!(await setItemStatus(user.id, id, status, resolution))) {
			return fail(404, { itemError: 'Item not found' });
		}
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

	file: async ({ request, locals }) => {
		const user = requireUser(locals);
		const parsed = await parse(fileSchema, request);
		if (!parsed.success) return fail(400, { itemError: firstError(parsed.error) });
		if (!(await fileItem(user.id, parsed.data.id, parsed.data.threadId))) {
			return fail(404, { itemError: 'Item or project not found' });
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
