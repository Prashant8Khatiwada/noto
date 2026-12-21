import { error, fail, redirect } from '@sveltejs/kit';
import { getThreadBySlug, updateNextStep } from '#lib/server/repositories/thread.js';
import { projectItems } from '#lib/server/repositories/items.js';
import { nextStepSchema } from '#lib/schemas/thread.js';
import { decisionInputSchema } from '#lib/schemas/decision.js';
import { activeThreadDecisions, createDecision } from '#lib/server/repositories/decisions.js';
import { formValues } from '#lib/utils/form.js';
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

export const load: PageServerLoad = async ({ parent, params }) => {
	const { user } = await parent();
	const thread = await requireThread(user.id, params.slug);
	const [items, decisions] = await Promise.all([
		projectItems(user.id, thread.id),
		activeThreadDecisions(user.id, thread.id)
	]);
	return { thread, ...items, decisions };
};

export const actions = {
	setNextStep: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const thread = await requireThread(user.id, params.slug);
		const parsed = nextStepSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { nextStepError: parsed.error.issues[0].message });
		await updateNextStep(user.id, thread.id, parsed.data.nextStep);
	},
	recordDecision: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const thread = await requireThread(user.id, params.slug);
		const values = formValues(await request.formData());
		// always this thread, whatever the form sent
		const parsed = decisionInputSchema.safeParse({ ...values, threadId: thread.id });
		if (!parsed.success) {
			return fail(400, {
				decisionValues: values,
				decisionErrors: z.flattenError(parsed.error).fieldErrors
			});
		}
		await createDecision(user.id, parsed.data);
	}
} satisfies Actions;
