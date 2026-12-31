import { error, fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { requireUser } from '#lib/server/guard.js';
import { ticking } from '#lib/server/repositories/streak.js';
import { quizzesOn } from '#lib/server/repositories/quiz.js';
import { LOCKED } from '#lib/quiz.js';
import { readingOn } from '#lib/server/repositories/reading.js';
import { userToday } from '#lib/server/user-day.js';
import { pagesOn } from '#lib/server/repositories/journal.js';
import { projectOpenItems } from '#lib/server/repositories/items.js';
import { publishState } from '#lib/server/repositories/published.js';
import {
	addSteps,
	deleteRoad,
	dropLine,
	ownRoad,
	tickRoad
} from '#lib/server/repositories/roadmaps.js';
import { closeInvite, company, inviteAlong, leaveRoad } from '#lib/server/repositories/walking.js';
import { idOf, walkerSchema, waveAction } from '#lib/server/walk-actions.js';
import { jsonField } from '#lib/utils/json.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, params }) => {
	const { user } = await parent();
	const road = z.uuid().safeParse(params.id).success ? await ownRoad(user.id, params.id) : null;
	if (!road) error(404, 'Roadmap not found');
	const [open, state, together, pages, reading, quizzes] = await Promise.all([
		projectOpenItems(user.id, road.threadId),
		publishState(user.id, road.threadId),
		company(user.id, road.id),
		pagesOn(user.id, road.id),
		readingOn(user.id, road.id),
		quizzesOn(user.id, road.id)
	]);
	return {
		road,
		questions: open.filter((i) => i.type === 'LOOP'),
		published: !!state.slug,
		together,
		pages,
		reading,
		quizzes
	};
};

const stepsSchema = z.object({
	stop: z.uuid(),
	steps: z.array(z.string().trim().min(1).max(200)).min(1).max(5)
});
const tickSchema = z.object({ node: z.uuid(), on: z.enum(['0', '1']) });

// Posted to from the roadmap's own page and from the Roadmap tab of its project
export const actions = {
	tick: async ({ request, locals, params, cookies }) => {
		const user = requireUser(locals);
		const parsed = tickSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success || !z.uuid().safeParse(params.id).success)
			return fail(400, { roadError: 'Invalid input' });
		const { node, on } = parsed.data;
		const line = { id: node, on: on === '1', day: userToday(cookies) };
		let result = 'missing' as Awaited<ReturnType<typeof tickRoad>>;
		const reached = await ticking(user.id, line, async () => {
			result = await tickRoad(user.id, params.id, node, line.on);
			return result === 'ok';
		});
		if (result === 'question')
			return fail(400, { roadError: 'This is an open question. Answer it under Open loops.' });
		if (result === 'locked') return fail(409, { roadError: LOCKED });
		if (result === 'missing')
			return fail(404, { roadError: 'That line is gone. Reload the page.' });
		return { reached };
	},

	// a stop or step deleted, with what's under it
	drop: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const node = z.uuid().safeParse((await request.formData()).get('node'));
		if (!node.success) return fail(400, { roadError: 'Invalid input' });
		const result = await dropLine(user.id, idOf(params), node.data);
		if (result === 'last')
			return fail(400, {
				roadError: 'It’s the only stop. Delete the roadmap instead, from its “⋯” menu.'
			});
		if (result === 'missing')
			return fail(404, { roadError: 'That line is gone. Reload the page.' });
	},

	// small steps, picked from what was suggested (StuckHere)
	steps: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const form = Object.fromEntries(await request.formData());
		const parsed = stepsSchema.safeParse({ ...form, steps: jsonField(form.steps) });
		if (!parsed.success) return fail(400, { roadError: 'Invalid input' });
		const result = await addSteps(user.id, idOf(params), parsed.data.stop, parsed.data.steps);
		if (result === 'full') return fail(400, { roadError: 'This roadmap is full.' });
		if (result === 'missing')
			return fail(404, { roadError: 'That stop is gone. Reload the page.' });
	},

	// walking together
	invite: async ({ locals, params }) => {
		if (!(await inviteAlong(requireUser(locals).id, idOf(params))))
			return fail(404, { roadError: 'Not found' });
	},
	closeInvite: async ({ locals, params }) => {
		if (!(await closeInvite(requireUser(locals).id, idOf(params))))
			return fail(404, { roadError: 'Not found' });
	},
	takeOff: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const parsed = walkerSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success || !(await leaveRoad(user.id, idOf(params), parsed.data.walker)))
			return fail(404, { roadError: 'They aren’t on this road any more.' });
	},
	wave: waveAction,

	delete: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		if ((await request.formData()).get('confirm') !== '1') return fail(400);
		if (!z.uuid().safeParse(params.id).success || !(await deleteRoad(user.id, params.id)))
			return fail(404, { roadError: 'Not found' });
		redirect(303, '/roadmap');
	}
} satisfies Actions;
