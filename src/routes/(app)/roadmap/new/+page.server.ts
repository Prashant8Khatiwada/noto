import { redirect } from '@sveltejs/kit';
import { saveNewRoad } from '#lib/server/road-actions.js';
import { offRoad } from '#lib/server/repositories/roadmaps.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { user, projects } = await parent();
	const project = projects.find((p) => p.id === url.searchParams.get('project'));
	// one roadmap to a project: this one is there to draw on
	if (project?.roadmap) redirect(303, `/roadmap/${project.roadmap.id}/edit`);
	return { projectId: project?.id ?? '', waiting: await offRoad(user.id, project?.id ?? null) };
};

export const actions = { save: saveNewRoad } satisfies Actions;
