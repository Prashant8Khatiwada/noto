import { redirect } from '@sveltejs/kit';
import { getDay } from '#lib/server/repositories/today.js';
import { reminderSettings } from '#lib/server/repositories/reminders.js';
import { createExampleProject } from '#lib/server/repositories/onboarding.js';
import { userToday } from '#lib/server/user-day.js';
import { addDays, isDay, weekdayOf } from '#lib/utils/day.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url }) => {
	// parent() runs the (app) layout load, which redirects if logged out
	const { user, today, projects } = await parent();
	// /today?day=2026-12-18 shows another day; anything else shows today
	const param = url.searchParams.get('day');
	const day = param && isDay(param) ? param : today;

	const page = await getDay(user.id, day, today);
	// Nothing written and no projects yet: show the welcome screen
	const isNew = !page.hasAnything && projects.length === 0;
	// once a week there's one to look back at
	const { weekDay } = await reminderSettings(user.id);
	const week = day === today && !isNew && weekdayOf(today) === weekDay ? addDays(today, -1) : null;
	return { day, ...page, isNew, week };
};

export const actions = {
	createExample: async ({ locals, cookies }) => {
		if (!locals.user) redirect(303, '/login');
		const project = await createExampleProject(locals.user.id, userToday(cookies));
		redirect(303, `/projects/${project.slug}`);
	}
} satisfies Actions;
