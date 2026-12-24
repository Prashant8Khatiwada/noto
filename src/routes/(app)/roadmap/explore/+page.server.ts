import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { requireUser } from '#lib/server/guard.js';
import { exploreRoads, readExplore, unlistRoad } from '#lib/server/repositories/explore.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, parent }) => {
	const { user } = await parent();
	const query = readExplore(url);
	return { query, ...(await exploreRoads(query, user.id)) };
};

export const actions = {
	unlist: async ({ request, locals }) => {
		const user = requireUser(locals);
		const project = z.uuid().safeParse((await request.formData()).get('project'));
		if (!project.success || !(await unlistRoad(user.id, project.data))) return fail(404);
	}
} satisfies Actions;
