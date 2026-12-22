import { redirect } from '@sveltejs/kit';
import { navCounts } from '#lib/server/repositories/nav.js';
import { threadOptions } from '#lib/server/repositories/thread.js';
import { stickyNotes } from '#lib/server/repositories/items.js';
import { userToday } from '#lib/server/user-day.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, cookies }) => {
	if (!locals.user) redirect(303, '/login');
	const [counts, projects, notes] = await Promise.all([
		navCounts(locals.user.id),
		threadOptions(locals.user.id),
		stickyNotes(locals.user.id)
	]);
	// projects feed the capture box's #tag autocomplete; today drives its @date preview;
	// notes are the sticky notes behind the button at the top right
	return { user: locals.user, counts, projects, stickyNotes: notes, today: userToday(cookies) };
};
