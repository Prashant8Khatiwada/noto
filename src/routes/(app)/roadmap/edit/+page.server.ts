import { redirect } from '@sveltejs/kit';
import { saveNewRoad } from '#lib/server/road-actions.js';
import { offRoad } from '#lib/server/repositories/roadmaps.js';
import type { Actions, PageServerLoad } from './$types';

// The roadmap of a project, by the project: /roadmap/edit?project=…
export const load: PageServerLoad = async ({ parent, url }) => {
	const { user, projects } = await parent();
	const project = projects.find((p) => p.id === url.searchParams.get('project'));
	if (!project) redirect(303, '/roadmap/new');
	if (project.roadmap) redirect(303, `/roadmap/${project.roadmap.id}/edit`);
	return {
		project,
		waiting: await offRoad(user.id, project.id)
	};
};

export const actions = { save: saveNewRoad } satisfies Actions;
