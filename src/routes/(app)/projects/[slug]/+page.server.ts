import { error, fail, redirect } from '@sveltejs/kit';
import {
	deleteThread,
	getThreadBySlug,
	setArchived,
	setPinned,
	updateNextStep,
	updateThread
} from '#lib/server/repositories/thread.js';
import { projectOpenItems } from '#lib/server/repositories/items.js';
import { projectTimeline } from '#lib/server/repositories/timeline.js';
import { activeThreadDecisions } from '#lib/server/repositories/decisions.js';
import { editThreadSchema, nextStepSchema } from '#lib/schemas/thread.js';
import { userTimeZone } from '#lib/server/user-day.js';
import { z } from 'zod';
import type { Actions, PageServerLoad } from './$types';

// Layout loads don't run for form actions, so every action checks auth itself
function requireUser(locals: App.Locals) {
	if (!locals.user) redirect(303, '/login');
	return locals.user;
}

async function requireThread(userId: string, slug: string) {
	const thread = await getThreadBySlug(userId, slug);
	if (!thread) error(404, 'Project not found');
	return thread;
}

export const load: PageServerLoad = async ({ parent, params, url, cookies }) => {
	const { user } = await parent();
	const thread = await requireThread(user.id, params.slug);
	// newest first by default; ?order=asc reads the story from the beginning
	const order = url.searchParams.get('order') === 'asc' ? 'asc' : 'desc';
	const [timeline, open, decisions] = await Promise.all([
		projectTimeline(user.id, thread, userTimeZone(cookies), order),
		projectOpenItems(user.id, thread.id),
		activeThreadDecisions(user.id, thread.id)
	]);
	return { thread, timeline, open, decisions, order };
};

export const actions = {
	setNextStep: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const thread = await requireThread(user.id, params.slug);
		const parsed = nextStepSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { nextStepError: parsed.error.issues[0].message });
		await updateNextStep(user.id, thread.id, parsed.data.nextStep);
	},

	edit: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const thread = await requireThread(user.id, params.slug);
		const form = Object.fromEntries(await request.formData());
		const parsed = editThreadSchema.safeParse(form);
		if (!parsed.success) {
			return fail(400, {
				form: 'edit',
				values: form,
				errors: z.flattenError(parsed.error).fieldErrors
			});
		}
		const updated = await updateThread(user.id, thread.id, parsed.data);
		if (updated && updated.slug !== thread.slug) redirect(303, `/projects/${updated.slug}`);
		return { form: 'edit', saved: true };
	},

	pin: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const thread = await requireThread(user.id, params.slug);
		const pinned = (await request.formData()).get('pinned') === '1';
		await setPinned(user.id, thread.id, pinned);
		return { pinned };
	},

	archive: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const thread = await requireThread(user.id, params.slug);
		const archived = (await request.formData()).get('archived') === '1';
		await setArchived(user.id, thread.id, archived);
		return { archived };
	},

	delete: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const thread = await requireThread(user.id, params.slug);
		const fd = await request.formData();
		if (fd.get('confirm') !== '1') return fail(400, { form: 'delete' });
		await deleteThread(user.id, thread.id);
		redirect(303, '/projects');
	}
} satisfies Actions;
