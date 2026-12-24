import { error, fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { requireUser } from '#lib/server/guard.js';
import { projectOpenItems } from '#lib/server/repositories/items.js';
import { publishState } from '#lib/server/repositories/published.js';
import { deleteRoad, ownRoad, tickRoad } from '#lib/server/repositories/roadmaps.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { user } = await parent();
	const road = z.uuid().safeParse(params.id).success ? await ownRoad(user.id, params.id) : null;
	if (!road) error(404, 'Roadmap not found');
	const [open, state] = await Promise.all([
		projectOpenItems(user.id, road.threadId),
		publishState(user.id, road.threadId)
	]);
	return { road, questions: open.filter((i) => i.type === 'LOOP'), published: !!state.slug };
};

const tickSchema = z.object({ node: z.uuid(), on: z.enum(['0', '1']) });

// Posted to from the roadmap's own page and from the Roadmap tab of its project
export const actions = {
	tick: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const parsed = tickSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success || !z.uuid().safeParse(params.id).success)
			return fail(400, { roadError: 'Invalid input' });
		const { node, on } = parsed.data;
		const result = await tickRoad(user.id, params.id, node, on === '1');
		if (result === 'question')
			return fail(400, { roadError: 'This is an open question. Answer it in its project.' });
		if (result === 'missing')
			return fail(404, { roadError: 'That line is gone. Reload the page.' });
	},

	delete: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		if ((await request.formData()).get('confirm') !== '1') return fail(400);
		if (!z.uuid().safeParse(params.id).success || !(await deleteRoad(user.id, params.id)))
			return fail(404, { roadError: 'Not found' });
		redirect(303, '/roadmap');
	}
} satisfies Actions;
