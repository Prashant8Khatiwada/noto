import { redirect } from '@sveltejs/kit';
import { navCounts } from '#lib/server/repositories/nav.js';
import { threadOptions } from '#lib/server/repositories/thread.js';
import { userToday } from '#lib/server/user-day.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, cookies }) => {
	if (!locals.user) redirect(303, '/login');
	const [counts, projects] = await Promise.all([
		navCounts(locals.user.id),
		threadOptions(locals.user.id)
	]);
	// projects feed the capture bar's #tag autocomplete; today drives its @date preview
	return { user: locals.user, counts, projects, today: userToday(cookies) };
};
