import { fail, redirect } from '@sveltejs/kit';
import { loopFiltersSchema, createStandaloneLoopSchema } from '#lib/schemas/open-loop.js';
import {
	listOpenLoops,
	threadOptions,
	createLoop,
	setLoopStatus
} from '#lib/server/repositories/open-loops.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url }) => {
	// parent() runs the (app) layout load, which redirects if logged out
	const { user } = await parent();
	const filters = loopFiltersSchema.parse(Object.fromEntries(url.searchParams));
	const [{ loops, counts }, threads] = await Promise.all([
		listOpenLoops(user.id, filters),
		threadOptions(user.id)
	]);
	return { loops, counts, threads, filters };
};

// Layout loads don't run for form actions, so every action checks auth itself
function requireUser(locals: App.Locals) {
	if (!locals.user) redirect(303, '/login');
	return locals.user;
}

function idFrom(fd: FormData) {
	const id = fd.get('id');
	return typeof id === 'string' && id ? id : null;
}

export const actions = {
	create: async ({ request, locals }) => {
		const user = requireUser(locals);
		const parsed = createStandaloneLoopSchema.safeParse(
			Object.fromEntries(await request.formData())
		);
		if (!parsed.success) return fail(400, { createError: parsed.error.issues[0].message });
		const loop = await createLoop(user.id, parsed.data);
		if (!loop) return fail(400, { createError: 'Thread not found' });
	},

	resolve: async ({ request, locals }) => {
		const user = requireUser(locals);
		const fd = await request.formData();
		const id = idFrom(fd);
		if (!id) return fail(400, { loopError: 'Missing loop id' });
		const raw = fd.get('resolution');
		const resolution = typeof raw === 'string' ? raw.trim() || null : null;
		await setLoopStatus(user.id, id, 'RESOLVED', resolution);
	},

	drop: async ({ request, locals }) => {
		const user = requireUser(locals);
		const id = idFrom(await request.formData());
		if (!id) return fail(400, { loopError: 'Missing loop id' });
		await setLoopStatus(user.id, id, 'DROPPED');
	},

	reopen: async ({ request, locals }) => {
		const user = requireUser(locals);
		const id = idFrom(await request.formData());
		if (!id) return fail(400, { loopError: 'Missing loop id' });
		await setLoopStatus(user.id, id, 'OPEN');
	}
} satisfies Actions;
