import { projectOpenItems, roadItems, roads } from '#lib/server/repositories/items.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { user } = await parent();
	const projects = await roads(user.id);
	const asked = url.searchParams.get('project');
	// anything unknown falls back to the first one
	const shown = projects.find((p) => p.id === asked) ?? projects[0];
	const [items, open] = shown
		? await Promise.all([roadItems(user.id, shown.id), projectOpenItems(user.id, shown.id)])
		: [[], []];
	return {
		roads: projects,
		shown: shown ? { id: shown.id, title: shown.title, slug: shown.slug } : null,
		items,
		questions: open.filter((i) => i.type === 'LOOP')
	};
};
