import { z } from 'zod';
import { closedItems, itemCounts, openItemsGrouped } from '#lib/server/repositories/items.js';
import type { PageServerLoad } from './$types';

// .catch() means a garbage URL like ?show=banana falls back to the default
const filtersSchema = z.object({
	show: z.enum(['OPEN', 'DONE', 'DROPPED']).catch('OPEN'),
	type: z.enum(['ALL', 'TODO', 'LOOP']).catch('ALL'),
	// '' = every project, 'none' = what's in no project
	project: z
		.union([z.literal('none'), z.uuid()])
		.or(z.literal(''))
		.catch('')
});

export const load: PageServerLoad = async ({ parent, url }) => {
	// parent() runs the (app) layout load, which redirects if logged out
	const { user, today } = await parent();
	const filters = filtersSchema.parse(Object.fromEntries(url.searchParams));
	const thread = filters.project === 'none' ? null : filters.project || undefined;
	const [groups, closed, counts] = await Promise.all([
		filters.show === 'OPEN' ? openItemsGrouped(user.id, today, filters.type, thread) : null,
		filters.show === 'OPEN' ? [] : closedItems(user.id, filters.show, filters.type, thread),
		itemCounts(user.id, filters.type, thread)
	]);
	return { groups, closed, counts, filters };
};
