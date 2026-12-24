import { weekSummary } from '#lib/server/emails.js';
import { isQuiet, lookBack } from '#lib/server/repositories/look-back.js';
import { userTimeZone } from '#lib/server/user-day.js';
import { isDay } from '#lib/utils/day.js';
import type { PageServerLoad } from './$types';

// The seven days up to ?to=…, or up to today
export const load: PageServerLoad = async ({ parent, url, cookies }) => {
	const { user, today } = await parent();
	const asked = url.searchParams.get('to') ?? '';
	const to = isDay(asked) && asked < today ? asked : today;
	const week = await lookBack(user.id, to, userTimeZone(cookies));
	return { week, quiet: isQuiet(week), summary: weekSummary(week) };
};
