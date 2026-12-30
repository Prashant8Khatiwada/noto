import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { isWhat } from '#lib/activity.js';
import { requireUser } from '#lib/server/guard.js';
import { activityPlaces, clearActivity, listActivity } from '#lib/server/repositories/activity.js';
import { userTimeZone } from '#lib/server/user-day.js';
import { todayIn } from '#lib/utils/day.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url, cookies }) => {
	const { user } = await parent();
	const id = (name: string) => z.uuid().safeParse(url.searchParams.get(name)).data;
	const what = url.searchParams.get('what');
	const filters = { what: isWhat(what) ? what : undefined, threadId: id('project') };
	const after = id('after');
	const [{ entries, older }, places] = await Promise.all([
		listActivity(user.id, { ...filters, after }),
		activityPlaces(user.id)
	]);
	const timeZone = userTimeZone(cookies);
	const time = new Intl.DateTimeFormat('en', { timeZone: safe(timeZone), timeStyle: 'short' });
	const days: { day: string; entries: ((typeof entries)[number] & { time: string })[] }[] = [];
	for (const e of entries) {
		const day = todayIn(timeZone, e.createdAt);
		const row = { ...e, time: time.format(e.createdAt) };
		if (days.at(-1)?.day === day) days.at(-1)?.entries.push(row);
		else days.push({ day, entries: [row] });
	}
	return { days, older, places, filters, paged: !!after };
};

/** The cookie can say anything. */
function safe(timeZone: string) {
	try {
		new Intl.DateTimeFormat('en', { timeZone });
		return timeZone;
	} catch {
		return 'UTC';
	}
}

export const actions = {
	clear: async ({ request, locals }) => {
		const user = requireUser(locals);
		if ((await request.formData()).get('confirm') !== '1') return fail(400);
		await clearActivity(user.id);
	}
} satisfies Actions;
