import { exploreRoads, readExplore } from '#lib/server/repositories/explore.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url }) => {
	const query = readExplore(url);
	return { query, ...(await exploreRoads(query)) };
};
