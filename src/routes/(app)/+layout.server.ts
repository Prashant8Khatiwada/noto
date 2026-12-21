import { redirect } from '@sveltejs/kit';
import { navCounts } from '#lib/server/repositories/nav.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(303, '/login');
	return { user: locals.user, counts: await navCounts(locals.user.id) };
};
