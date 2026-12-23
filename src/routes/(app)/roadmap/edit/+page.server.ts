import { fail, redirect } from '@sveltejs/kit';
import { saveRoadSchema } from '#lib/schemas/roadmap.js';
import { requireUser } from '#lib/server/guard.js';
import { roadMaterial, saveRoad } from '#lib/server/repositories/items.js';
import { createThread } from '#lib/server/repositories/thread.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { user, projects } = await parent();
	const project = projects.find((p) => p.id === url.searchParams.get('project')) ?? null;
	return {
		project: project && { id: project.id, title: project.title },
		material: await roadMaterial(user.id, project?.id ?? null)
	};
};

function json(value: FormDataEntryValue | null): unknown {
	try {
		return typeof value === 'string' ? JSON.parse(value) : null;
	} catch {
		return null;
	}
}

export const actions = {
	save: async ({ request, locals }) => {
		const user = requireUser(locals);
		const parsed = saveRoadSchema.safeParse(json((await request.formData()).get('data')));
		if (!parsed.success) return fail(400, { roadError: parsed.error.issues[0].message });
		const { target, title, ...road } = parsed.data;
		if (target === 'new' && !title) return fail(400, { roadError: 'Say where it leads' });
		if (target === 'new' && !road.stops.length)
			return fail(400, { roadError: 'Add at least one stop' });
		const id =
			target === 'new' ? (await createThread(user.id, { title, kind: 'PROJECT' })).id : target;
		if (!(await saveRoad(user.id, id, road)))
			return fail(400, { roadError: 'Something changed in the meantime. Reload and try again.' });
		redirect(303, `/roadmap?project=${id}`);
	}
} satisfies Actions;
