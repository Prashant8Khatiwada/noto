import { error, fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { requireUser } from '#lib/server/guard.js';
import { readPage } from '#lib/server/journal-form.js';
import { stopFor, writePage } from '#lib/server/repositories/journal.js';
import { moveOn } from '#lib/server/repositories/streak.js';
import { userToday } from '#lib/server/user-day.js';
import type { Actions, PageServerLoad } from './$types';

const stopOf = (url: URL) => z.uuid().safeParse(url.searchParams.get('stop')).data;

// A page about a stop: /journal/new?stop=<id>
export const load: PageServerLoad = async ({ parent, url }) => {
	const { user } = await parent();
	const id = stopOf(url);
	const stop = id ? await stopFor(user.id, id) : null;
	if (!id || !stop) error(404, 'That stop is gone');
	if (stop.page) redirect(303, `/journal/${stop.page}/edit`);
	// first walk it, then tell about it
	if (!stop.done) redirect(303, stop.path);
	return { id, stop: stop.stop, road: stop.road, place: stop.place, path: stop.path };
};

export const actions = {
	default: async ({ request, locals, url, cookies }) => {
		const user = requireUser(locals);
		const { page, error: wrong } = await readPage(request);
		if (!page) return fail(400, { journalError: wrong });
		const id = stopOf(url);
		const saved = id ? await writePage(user.id, id, page) : 'missing';
		if (saved === 'missing') return fail(404, { journalError: 'That stop is gone.' });
		if (saved === 'ahead')
			return fail(400, { journalError: 'Finish the stop first, then write about it.' });
		await moveOn(user.id, userToday(cookies));
		redirect(303, `/journal/${saved.id}`);
	}
} satisfies Actions;
