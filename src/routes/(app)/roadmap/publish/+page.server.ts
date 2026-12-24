import { error, fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { choicesSchema } from '#lib/published.js';
import { requireUser } from '#lib/server/guard.js';
import {
	publishMaterial,
	publishState,
	saveDraft,
	unpublish
} from '#lib/server/repositories/published.js';
import type { Actions, PageServerLoad } from './$types';

const projectOf = (url: URL) => {
	const id = z.uuid().safeParse(url.searchParams.get('project'));
	if (!id.success) error(404, 'Project not found');
	return id.data;
};

export const load: PageServerLoad = async ({ locals, url }) => {
	const user = requireUser(locals);
	const id = projectOf(url);
	const [material, state] = await Promise.all([
		publishMaterial(user.id, id),
		publishState(user.id, id)
	]);
	if (!material) error(404, 'Project not found');
	return { material, state };
};

function json(value: FormDataEntryValue | null): unknown {
	try {
		return typeof value === 'string' ? JSON.parse(value) : null;
	} catch {
		return null;
	}
}

export const actions = {
	save: async ({ request, locals, url }) => {
		const user = requireUser(locals);
		const id = projectOf(url);
		const parsed = choicesSchema.safeParse(json((await request.formData()).get('data')));
		if (!parsed.success) return fail(400, { publishError: parsed.error.issues[0].message });
		const problem = await saveDraft(user.id, id, parsed.data);
		if (problem) return fail(400, { publishError: problem });
		redirect(303, `/r/preview/${id}`);
	},
	unpublish: async ({ locals, url }) => {
		const user = requireUser(locals);
		if (!(await unpublish(user.id, projectOf(url))))
			return fail(404, { publishError: 'Not found' });
	}
} satisfies Actions;
