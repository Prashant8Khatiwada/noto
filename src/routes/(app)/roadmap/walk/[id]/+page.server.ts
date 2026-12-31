import { error, fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { requireUser } from '#lib/server/guard.js';
import { ticking } from '#lib/server/repositories/streak.js';
import { quizzesOn } from '#lib/server/repositories/quiz.js';
import { LOCKED } from '#lib/quiz.js';
import { readingOn } from '#lib/server/repositories/reading.js';
import { userToday } from '#lib/server/user-day.js';
import { pagesOn } from '#lib/server/repositories/journal.js';
import { leaveRoad, tickWalk, walk } from '#lib/server/repositories/walking.js';
import { idOf, waveAction } from '#lib/server/walk-actions.js';
import type { Actions, PageServerLoad } from './$types';

// Somebody else's road, walked along: one's own ticks, nothing of the project
export const load: PageServerLoad = async ({ parent, params }) => {
	const { user } = await parent();
	const road = await walk(user.id, idOf(params));
	if (!road) error(404, 'You aren’t on this road');
	const [pages, reading, quizzes] = await Promise.all([
		pagesOn(user.id, road.id),
		readingOn(user.id, road.id),
		quizzesOn(user.id, road.id)
	]);
	return { road, pages, reading, quizzes };
};

const tickSchema = z.object({ node: z.uuid(), on: z.enum(['0', '1']) });

export const actions = {
	tick: async ({ request, locals, params, cookies }) => {
		const user = requireUser(locals);
		const parsed = tickSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { roadError: 'Invalid input' });
		const { node, on } = parsed.data;
		const line = { id: node, on: on === '1', day: userToday(cookies) };
		let result = 'missing' as Awaited<ReturnType<typeof tickWalk>>;
		const reached = await ticking(user.id, line, async () => {
			result = await tickWalk(user.id, idOf(params), node, line.on);
			return result === 'ok';
		});
		if (result === 'locked') return fail(409, { roadError: LOCKED });
		if (result === 'missing')
			return fail(404, { roadError: 'That line is gone. Reload the page.' });
		return { reached };
	},
	wave: waveAction,
	leave: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		if ((await request.formData()).get('confirm') !== '1') return fail(400);
		if (!(await leaveRoad(user.id, idOf(params)))) return fail(404, { roadError: 'Not found' });
		redirect(303, '/roadmap');
	}
} satisfies Actions;
