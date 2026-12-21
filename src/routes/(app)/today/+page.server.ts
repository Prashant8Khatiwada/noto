import { fail, redirect } from '@sveltejs/kit';
import { getTodayOverview } from '#lib/server/repositories/today.js';
import { resolveOpenLoop } from '#lib/server/repositories/capture.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	// parent() runs the (app) layout load, which redirects if logged out
	const { user } = await parent();
	return { overview: await getTodayOverview(user.id) };
};

export const actions = {
	resolveLoop: async ({ request, locals }) => {
		// Layout loads don't run for form actions, so check auth here
		if (!locals.user) redirect(303, '/login');

		const id = (await request.formData()).get('id');
		if (typeof id !== 'string' || !id) return fail(400, { loopError: 'Missing loop id' });
		await resolveOpenLoop(locals.user.id, id, null);
	}
} satisfies Actions;
