import { error, fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { ownRoadSchema } from '#lib/schemas/own-road.js';
import { requireUser } from '#lib/server/guard.js';
import { quizzesIn } from '#lib/server/repositories/quiz.js';
import { offRoad, ownRoad, saveRoad } from '#lib/server/repositories/roadmaps.js';
import { jsonField } from '#lib/utils/json.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { user } = await parent();
	const road = z.uuid().safeParse(params.id).success ? await ownRoad(user.id, params.id) : null;
	if (!road) error(404, 'Roadmap not found');
	const [waiting, quizzes] = await Promise.all([
		offRoad(user.id, road.threadId),
		quizzesIn(user.id, road.id)
	]);
	return { road, waiting, quizzes };
};

export const actions = {
	save: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const parsed = ownRoadSchema.safeParse(jsonField((await request.formData()).get('data')));
		if (!parsed.success) return fail(400, { roadError: parsed.error.issues[0].message });
		const result = z.uuid().safeParse(params.id).success
			? await saveRoad(user.id, params.id, parsed.data)
			: 'missing';
		if (result === 'missing') return fail(404, { roadError: 'Roadmap not found' });
		if (result === 'changed')
			return fail(409, {
				roadError: 'This roadmap was changed somewhere else in the meantime. Reload to see it.'
			});
		redirect(303, `/roadmap/${params.id}`);
	}
} satisfies Actions;
