import { redirect } from '@sveltejs/kit';
import { exploreRoads, readExplore } from '#lib/server/repositories/explore.js';
import type { PageServerLoad } from './$types';

// Explore for people without an account; the others get it inside the app
export const load: PageServerLoad = async ({ locals, url }) => {
	if (locals.user) redirect(303, `/roadmap/explore${url.search}`);
	const query = readExplore(url);
	return { query, ...(await exploreRoads(query)) };
};
