import { z } from 'zod';
import { closedItems, itemCounts, openItemsGrouped } from '#lib/server/repositories/items.js';
import type { PageServerLoad } from './$types';

// .catch() means a garbage URL like ?show=banana falls back to the default
const filtersSchema = z.object({
	show: z.enum(['OPEN', 'DONE', 'DROPPED']).catch('OPEN'),
	type: z.enum(['ALL', 'TODO', 'LOOP']).catch('ALL')
});

export const load: PageServerLoad = async ({ parent, url }) => {
	// parent() runs the (app) layout load, which redirects if logged out
	const { user, today } = await parent();
	const filters = filtersSchema.parse(Object.fromEntries(url.searchParams));
	const [groups, closed, counts] = await Promise.all([
		filters.show === 'OPEN' ? openItemsGrouped(user.id, today, filters.type) : null,
		filters.show === 'OPEN' ? [] : closedItems(user.id, filters.show, filters.type),
		itemCounts(user.id, filters.type)
	]);
	return { groups, closed, counts, filters };
};
