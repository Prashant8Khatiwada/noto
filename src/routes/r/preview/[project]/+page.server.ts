import { error, fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { forReaders } from '#lib/published.js';
import { requireUser } from '#lib/server/guard.js';
import { draftPage, publishDraft } from '#lib/server/repositories/published.js';
import { todayIn } from '#lib/utils/day.js';
import type { Actions, PageServerLoad } from './$types';

// The page exactly as it will be public. Only its owner can open this.
export const load: PageServerLoad = async ({ params, locals, setHeaders }) => {
	const user = requireUser(locals);
	const draft = z.uuid().safeParse(params.project).success
		? await draftPage(user.id, params.project)
		: null;
	if (!draft) error(404, 'Nothing to preview here');
	setHeaders({ 'x-robots-tag': 'noindex, nofollow', 'cache-control': 'private, no-store' });
	return { ...draft, page: forReaders(draft.page), project: params.project, today: todayIn('UTC') };
};

export const actions = {
	publish: async ({ params, locals, request }) => {
		const user = requireUser(locals);
		const stamp = (await request.formData()).get('stamp');
		const ok =
			z.uuid().safeParse(params.project).success &&
			typeof stamp === 'string' &&
			(await publishDraft(user.id, params.project, stamp));
		if (!ok)
			return fail(409, { publishError: 'It changed in the meantime. Look at it once more.' });
		redirect(303, `/roadmap/publish?project=${params.project}`);
	}
} satisfies Actions;
