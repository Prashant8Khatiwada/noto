import { error, fail, redirect } from '@sveltejs/kit';
import { requireUser } from '#lib/server/guard.js';
import { readPage } from '#lib/server/journal-form.js';
import { changePage, journalPage } from '#lib/server/repositories/journal.js';
import { idOf } from '#lib/server/walk-actions.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { user } = await parent();
	const page = await journalPage(user.id, idOf(params));
	if (!page) error(404, 'That page is gone');
	return { page };
};

export const actions = {
	default: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const { page, error: wrong } = await readPage(request);
		if (!page) return fail(400, { journalError: wrong });
		const saved = await changePage(user.id, idOf(params), page);
		if (!saved) return fail(404, { journalError: 'That page is gone.' });
		redirect(303, `/journal/${saved.id}`);
	}
} satisfies Actions;
