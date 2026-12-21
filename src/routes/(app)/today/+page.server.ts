import { redirect } from '@sveltejs/kit';
import { getTodayOverview } from '#lib/server/repositories/today.js';
import { createExampleProject } from '#lib/server/repositories/onboarding.js';
import { userToday } from '#lib/server/user-day.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	// parent() runs the (app) layout load, which redirects if logged out
	const { user, today } = await parent();
	const overview = await getTodayOverview(user.id, today);
	// Nothing written yet: show the welcome screen instead of an empty page
	const isNew = overview.activeCount === 0 && overview.itemCount === 0;
	return { overview, isNew };
};

export const actions = {
	createExample: async ({ locals, cookies }) => {
		if (!locals.user) redirect(303, '/login');
		const project = await createExampleProject(locals.user.id, userToday(cookies));
		redirect(303, `/projects/${project.slug}`);
	}
} satisfies Actions;
