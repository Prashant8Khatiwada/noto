import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { ownRoadSchema } from '#lib/schemas/own-road.js';
import { requireUser } from '#lib/server/guard.js';
import { createRoad } from '#lib/server/repositories/roadmaps.js';
import { jsonField } from '#lib/utils/json.js';

const PROBLEMS = {
	missing: 'Project not found',
	taken: 'This project has a roadmap already. Reload to see it.',
	changed: 'One of its to-dos changed in the meantime. Reload and try again.'
};

/** Saves a road drawn for the first time, from any of the pages it can be drawn on. */
export async function saveNewRoad({ request, locals }: RequestEvent) {
	const user = requireUser(locals);
	const parsed = ownRoadSchema.safeParse(jsonField((await request.formData()).get('data')));
	if (!parsed.success) return fail(400, { roadError: parsed.error.issues[0].message });
	const made = await createRoad(user.id, parsed.data);
	if ('error' in made)
		return fail(made.error === 'missing' ? 404 : 409, { roadError: PROBLEMS[made.error] });
	redirect(303, `/roadmap/${made.id}`);
}
