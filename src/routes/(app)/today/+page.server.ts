import { getToday } from '#lib/server/repositories/today.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	// parent() runs the (app) layout load, which redirects if logged out
	const { user } = await parent();
	return { user, ...(await getToday(user.id)) };
};
