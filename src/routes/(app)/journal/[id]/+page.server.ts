import { error, fail, redirect } from '@sveltejs/kit';
import { requireUser } from '#lib/server/guard.js';
import { deletePage, journalPage } from '#lib/server/repositories/journal.js';
import { idOf } from '#lib/server/walk-actions.js';
import { userTimeZone } from '#lib/server/user-day.js';
import { todayIn } from '#lib/utils/day.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params, cookies }) => {
	const { user } = await parent();
	const page = await journalPage(user.id, idOf(params));
	if (!page) error(404, 'That page is gone');
	return { page, day: todayIn(userTimeZone(cookies), page.createdAt) };
};

export const actions = {
	delete: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		if ((await request.formData()).get('confirm') !== '1') return fail(400);
		if (!(await deletePage(user.id, idOf(params)))) return fail(404);
		redirect(303, '/journal');
	}
} satisfies Actions;
