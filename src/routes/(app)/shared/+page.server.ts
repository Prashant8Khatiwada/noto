import { sharedWithMe } from '#lib/server/repositories/sharing.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const { user } = await parent();
	return { shared: await sharedWithMe(user.id) };
};
