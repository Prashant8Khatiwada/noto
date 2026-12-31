import { journal } from '#lib/server/repositories/journal.js';
import { userTimeZone } from '#lib/server/user-day.js';
import { todayIn } from '#lib/utils/day.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, cookies }) => {
	const { user } = await parent();
	const { pages, ...sum } = await journal(user.id);
	const zone = userTimeZone(cookies);
	return { ...sum, pages: pages.map((p) => ({ ...p, day: todayIn(zone, p.createdAt) })) };
};
