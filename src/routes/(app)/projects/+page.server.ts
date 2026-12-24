import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { parseCapture } from '#lib/capture/parse.js';
import { createThreadSchema } from '#lib/schemas/thread.js';
import { requireUser } from '#lib/server/guard.js';
import { captureItems } from '#lib/server/repositories/items.js';
import { freeRoads, projectFromRoad } from '#lib/server/repositories/roadmaps.js';
import { countArchived, createThread, listThreads } from '#lib/server/repositories/thread.js';
import { userToday } from '#lib/server/user-day.js';
import { templateById } from '#lib/templates.js';
import { redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url }) => {
	// parent() runs the (app) layout load, which redirects if logged out
	const { user } = await parent();
	const archived = url.searchParams.get('archived') === '1';
	const [threads, archivedCount, roads] = await Promise.all([
		listThreads(user.id, archived),
		countArchived(user.id),
		freeRoads(user.id)
	]);
	return { threads, archived, archivedCount, roads };
};

export const actions = {
	create: async ({ request, locals, cookies }) => {
		// Layout loads don't run for form actions, so check auth here
		const user = requireUser(locals);
		const form = Object.fromEntries(await request.formData());
		const parsed = createThreadSchema.safeParse(form);
		if (!parsed.success) {
			return fail(400, { values: form, errors: z.flattenError(parsed.error).fieldErrors });
		}
		const { template: templateId, roadmap, ...data } = parsed.data;
		if (roadmap) {
			const made = await projectFromRoad(user.id, roadmap, data);
			if (!made)
				return fail(404, {
					values: form,
					errors: { title: ['That roadmap is gone, or in a project already'] }
				});
			redirect(303, `/projects/${made.slug}`);
		}
		const template = templateById(templateId);
		const thread = await createThread(user.id, { ...data, nextStep: template?.nextStep });
		if (template) {
			const today = userToday(cookies);
			// template lines go in undated ("someday") so they don't crowd Today
			const lines = parseCapture(template.lines, today).map((i) => ({ ...i, day: null }));
			await captureItems(user.id, lines, today, thread.id);
		}
		redirect(303, `/projects/${thread.slug}`);
	}
} satisfies Actions;
