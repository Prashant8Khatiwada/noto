import { redirect } from '@sveltejs/kit';
import { publishedThreads } from '#lib/server/repositories/published.js';
import { ownRoads } from '#lib/server/repositories/roadmaps.js';
import { walks } from '#lib/server/repositories/walking.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { user, projects } = await parent();
	// ?project=…: that one's road, or a place to draw it
	const project = projects.find((p) => p.id === url.searchParams.get('project'));
	if (project)
		redirect(
			303,
			project.roadmap ? `/roadmap/${project.roadmap.id}` : `/roadmap/edit?project=${project.id}`
		);
	const [roads, along, published] = await Promise.all([
		ownRoads(user.id),
		walks(user.id),
		publishedThreads(user.id)
	]);
	return { roads, along, published };
};
