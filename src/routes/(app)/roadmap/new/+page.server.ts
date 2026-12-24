import { fail, redirect } from '@sveltejs/kit';
import { ownRoadSchema } from '#lib/schemas/own-road.js';
import { requireUser } from '#lib/server/guard.js';
import { createRoad } from '#lib/server/repositories/roadmaps.js';
import { jsonField } from '#lib/utils/json.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { projects } = await parent();
	return { projectId: projects.find((p) => p.id === url.searchParams.get('project'))?.id ?? '' };
};

export const actions = {
	save: async ({ request, locals }) => {
		const user = requireUser(locals);
		const parsed = ownRoadSchema.safeParse(jsonField((await request.formData()).get('data')));
		if (!parsed.success) return fail(400, { roadError: parsed.error.issues[0].message });
		const id = await createRoad(user.id, parsed.data);
		if (!id) return fail(404, { roadError: 'Project not found' });
		redirect(303, `/roadmap/${id}`);
	}
} satisfies Actions;
