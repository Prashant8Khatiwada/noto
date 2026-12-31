import { redirect } from '@sveltejs/kit';
import { navCounts } from '#lib/server/repositories/nav.js';
import { threadOptions } from '#lib/server/repositories/thread.js';
import { stickyNotes } from '#lib/server/repositories/items.js';
import { userToday } from '#lib/server/user-day.js';
import { aiStatus } from '#lib/server/repositories/ai-settings.js';
import { reminderSettings } from '#lib/server/repositories/reminders.js';
import { begunTexts, readingPace } from '#lib/server/repositories/pace.js';
import { standing } from '#lib/server/repositories/streak.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, cookies }) => {
	if (!locals.user) redirect(303, '/login');
	const [counts, projects, notes, ai, reminders, stands, pace, begun] = await Promise.all([
		navCounts(locals.user.id),
		threadOptions(locals.user.id),
		stickyNotes(locals.user.id),
		aiStatus(locals.user.id),
		reminderSettings(locals.user.id),
		standing(locals.user.id, userToday(cookies)),
		readingPace(locals.user.id),
		begunTexts(locals.user.id)
	]);
	// projects feed the capture box's #tag autocomplete; today drives its @date preview;
	// notes are the sticky notes behind the button at the top right
	// aiEnabled shows the optional AI buttons; everything works without it
	return {
		user: locals.user,
		counts,
		projects,
		stickyNotes: notes,
		standing: stands,
		/** how fast they read, for how long a text takes them */
		pace,
		/** the texts they began keep the pace they were begun with */
		begun,
		today: userToday(cookies),
		aiEnabled: !!ai,
		reminderHour: reminders.digestHour
	};
};
