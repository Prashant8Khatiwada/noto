import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	const { user } = await parent();
	return { user };
};

export const actions = {
	// later: add form actions here (logout is already handled by /logout)
} satisfies Actions;
