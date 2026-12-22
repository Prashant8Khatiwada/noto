import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { requireUser } from '#lib/server/guard.js';
import { listNotes, tagCounts } from '#lib/server/repositories/items.js';
import {
	deleteSavedSearch,
	listSavedSearches,
	MAX_SAVED,
	saveSearch
} from '#lib/server/repositories/saved-searches.js';
import { searchEverything } from '#lib/server/repositories/search.js';
import type { Actions, PageServerLoad } from './$types';

// .catch() means a garbage URL falls back to the default instead of erroring
const filtersSchema = z.object({
	q: z.string().trim().max(200).optional().catch(undefined),
	project: z.uuid().optional().catch(undefined),
	tag: z
		.string()
		.toLowerCase()
		.regex(/^[a-z][a-z0-9-]{0,39}$/)
		.optional()
		.catch(undefined),
	links: z
		.literal('1')
		.optional()
		.catch(undefined)
		.transform((v) => v === '1')
});

export const load: PageServerLoad = async ({ parent, url }) => {
	const { user } = await parent();
	const filters = filtersSchema.parse(Object.fromEntries(url.searchParams));
	const [tags, saved] = await Promise.all([tagCounts(user.id), listSavedSearches(user.id)]);
	// a search looks through everything; "links only" and browsing stay on notes
	if (filters.q && !filters.links) {
		return {
			filters,
			tags,
			saved,
			notes: [],
			results: await searchEverything(user.id, { ...filters, q: filters.q })
		};
	}
	return { filters, tags, saved, notes: await listNotes(user.id, filters), results: null };
};

const saveSchema = z.object({
	name: z.string().trim().min(1, 'Give it a name').max(60, 'Keep the name under 60 characters'),
	// only the filter part of a Knowledge address, e.g. "q=lease&tag=money"
	query: z
		.string()
		.max(400)
		.refine((v) => {
			const keys = [...new URLSearchParams(v).keys()];
			return keys.length > 0 && keys.every((k) => ['q', 'project', 'tag', 'links'].includes(k));
		}, 'Search for something first')
});

export const actions = {
	saveSearch: async ({ request, locals }) => {
		const user = requireUser(locals);
		const parsed = saveSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { savedError: parsed.error.issues[0].message });
		if (!(await saveSearch(user.id, parsed.data.name, parsed.data.query)))
			return fail(400, { savedError: `You can keep up to ${MAX_SAVED} searches.` });
		return { searchSaved: true };
	},
	deleteSearch: async ({ request, locals }) => {
		const user = requireUser(locals);
		const id = z.uuid().safeParse((await request.formData()).get('id'));
		if (!id.success || !(await deleteSavedSearch(user.id, id.data)))
			return fail(404, { savedError: 'Saved search not found' });
	}
} satisfies Actions;
