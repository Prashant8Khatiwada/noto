import { fail, redirect } from '@sveltejs/kit';
import { createThreadSchema } from '#lib/schemas/thread.js';
import { listThreads, createThread } from '#lib/server/repositories/thread.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	// parent() runs the (app) layout load, which redirects if logged out
	const { user } = await parent();
	return { threads: await listThreads(user.id) };
};

export const actions = {
	create: async ({ request, locals }) => {
		// Layout loads don't run for form actions, so check auth here
		if (!locals.user) redirect(303, '/login');

		const form = Object.fromEntries(await request.formData());
		const parsed = createThreadSchema.safeParse(form);
		if (!parsed.success) {
			return fail(400, { values: form, errors: parsed.error.flatten().fieldErrors });
		}

		const thread = await createThread(locals.user.id, parsed.data);
		redirect(303, `/projects/${thread.slug}`);
	}
} satisfies Actions;
