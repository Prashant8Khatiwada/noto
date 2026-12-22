import { z } from 'zod';
import { listNotes } from '#lib/server/repositories/items.js';
import { searchEverything } from '#lib/server/repositories/search.js';
import type { PageServerLoad } from './$types';

// .catch() means a garbage URL falls back to the default instead of erroring
const filtersSchema = z.object({
	q: z.string().trim().max(200).optional().catch(undefined),
	project: z.uuid().optional().catch(undefined),
	links: z
		.literal('1')
		.optional()
		.catch(undefined)
		.transform((v) => v === '1')
});

export const load: PageServerLoad = async ({ parent, url }) => {
	const { user } = await parent();
	const filters = filtersSchema.parse(Object.fromEntries(url.searchParams));
	// a search looks through everything; "links only" and browsing stay on notes
	if (filters.q && !filters.links) {
		return {
			filters,
			notes: [],
			results: await searchEverything(user.id, { q: filters.q, project: filters.project })
		};
	}
	return { filters, notes: await listNotes(user.id, filters), results: null };
};
