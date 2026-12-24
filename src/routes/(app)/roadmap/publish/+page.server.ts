import { error, fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { choicesSchema } from '#lib/published.js';
import { requireUser } from '#lib/server/guard.js';
import {
	draftPage,
	publishDraft,
	publishMaterial,
	publishState,
	saveDraft,
	unpublish
} from '#lib/server/repositories/published.js';
import { jsonField } from '#lib/utils/json.js';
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

export const actions = {
	save: async ({ request, locals, url }) => {
		const user = requireUser(locals);
		const id = projectOf(url);
		const parsed = choicesSchema.safeParse(jsonField((await request.formData()).get('data')));
		if (!parsed.success) return fail(400, { publishError: parsed.error.issues[0].message });
		const problem = await saveDraft(user.id, id, parsed.data);
		if (problem) return fail(400, { publishError: problem });
		redirect(303, `/r/preview/${id}`);
	},
	// The editor is the page, so what's on the screen is what gets public: `seen` is that
	// page, and if the project changed meanwhile nothing happens.
	publish: async ({ request, locals, url }) => {
		const user = requireUser(locals);
		const id = projectOf(url);
		const form = await request.formData();
		const seen = form.get('seen');
		const parsed = choicesSchema.safeParse(jsonField(form.get('data')));
		if (!parsed.success) return fail(400, { publishError: parsed.error.issues[0].message });
		const problem = await saveDraft(user.id, id, parsed.data, typeof seen === 'string' ? seen : '');
		if (problem) return fail(400, { publishError: problem });
		const draft = await draftPage(user.id, id);
		if (!draft || !(await publishDraft(user.id, id, draft.stamp)))
			return fail(409, { publishError: 'It changed in the meantime. Look at it once more.' });
		return { published: true };
	},
	unpublish: async ({ locals, url }) => {
		const user = requireUser(locals);
		if (!(await unpublish(user.id, projectOf(url))))
			return fail(404, { publishError: 'Not found' });
	}
} satisfies Actions;
