import { projectOpenItems, roadItems, roads } from '#lib/server/repositories/items.js';
import { ownRoads } from '#lib/server/repositories/roadmaps.js';
import { publishState } from '#lib/server/repositories/published.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { user } = await parent();
	const [projects, own] = await Promise.all([roads(user.id), ownRoads(user.id)]);
	const asked = url.searchParams.get('project');
	// none chosen: all of them to pick from, unless there's only one
	const shown =
		projects.find((p) => p.id === asked) ??
		(projects.length === 1 && !own.length ? projects[0] : null);
	const [items, open, state] = shown
		? await Promise.all([
				roadItems(user.id, shown.id),
				projectOpenItems(user.id, shown.id),
				publishState(user.id, shown.id)
			])
		: [[], [], null];
	return {
		roads: projects,
		own,
		shown: shown ? { id: shown.id, title: shown.title, slug: shown.slug } : null,
		items,
		published: !!state?.slug,
		questions: open.filter((i) => i.type === 'LOOP')
	};
};
