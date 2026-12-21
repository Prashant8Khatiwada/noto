import { fail, redirect } from '@sveltejs/kit';
import { getTodayOverview } from '#lib/server/repositories/today.js';
import { resolveOpenLoop } from '#lib/server/repositories/capture.js';
import { createExampleProject } from '#lib/server/repositories/onboarding.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	// parent() runs the (app) layout load, which redirects if logged out
	const { user } = await parent();
	const overview = await getTodayOverview(user.id);
	// No projects yet: show the welcome screen instead of an empty dashboard
	const isNew = overview.activeCount === 0 && overview.openLoopCount === 0;
	return { overview, isNew };
};

export const actions = {
	resolveLoop: async ({ request, locals }) => {
		// Layout loads don't run for form actions, so check auth here
		if (!locals.user) redirect(303, '/login');

		const id = (await request.formData()).get('id');
		if (typeof id !== 'string' || !id) return fail(400, { loopError: 'Missing loop id' });
		await resolveOpenLoop(locals.user.id, id, null);
	},

	createExample: async ({ locals }) => {
		if (!locals.user) redirect(303, '/login');
		const project = await createExampleProject(locals.user.id);
		redirect(303, `/projects/${project.slug}`);
	}
} satisfies Actions;
