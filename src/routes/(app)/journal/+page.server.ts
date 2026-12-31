import { fail } from '@sveltejs/kit';
import { requireUser } from '#lib/server/guard.js';
import { restoreStreak } from '#lib/server/repositories/streak.js';
import { journal, unwritten } from '#lib/server/repositories/journal.js';
import { userTimeZone, userToday } from '#lib/server/user-day.js';
import { todayIn } from '#lib/utils/day.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, cookies }) => {
	const { user } = await parent();
	const [{ pages, ...sum }, toWrite] = await Promise.all([journal(user.id), unwritten(user.id)]);
	const zone = userTimeZone(cookies);
	return {
		...sum,
		unwritten: toWrite,
		pages: pages.map((p) => ({ ...p, day: todayIn(zone, p.createdAt) }))
	};
};

export const actions = {
	// from the top bar and from Today
	restore: async ({ locals, cookies }) => {
		const result = await restoreStreak(requireUser(locals).id, userToday(cookies));
		if (result === 'none') return fail(400, { roadError: 'No restores left' });
		if (result === 'whole') return fail(400, { roadError: 'There is nothing to restore' });
	}
} satisfies Actions;
