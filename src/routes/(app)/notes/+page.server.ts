import { z } from 'zod';
import { ENTRY_KINDS } from '#lib/schemas/thread.js';
import { listNotes } from '#lib/server/repositories/notes.js';
import { threadOptions } from '#lib/server/repositories/open-loops.js';
import type { PageServerLoad } from './$types';

// .catch() means a garbage URL falls back to the default instead of erroring
const filtersSchema = z.object({
	kind: z.enum([...ENTRY_KINDS, 'ALL']).catch('ALL'),
	project: z.uuid().optional().catch(undefined)
});

export const load: PageServerLoad = async ({ parent, url }) => {
	const { user } = await parent();
	const filters = filtersSchema.parse(Object.fromEntries(url.searchParams));
	const [notes, projects] = await Promise.all([
		listNotes(user.id, filters),
		threadOptions(user.id)
	]);
	return { notes, projects, filters };
};
