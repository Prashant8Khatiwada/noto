import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { decisionFiltersSchema, decisionInputSchema } from '#lib/schemas/decision.js';
import { createDecision, listDecisions } from '#lib/server/repositories/decisions.js';
import { threadOptions } from '#lib/server/repositories/open-loops.js';
import { formValues } from '#lib/utils/form.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url }) => {
	// parent() runs the (app) layout load, which redirects if logged out
	const { user } = await parent();
	const filters = decisionFiltersSchema.parse(Object.fromEntries(url.searchParams));
	const [decisions, threads] = await Promise.all([
		listDecisions(user.id, filters),
		threadOptions(user.id)
	]);
	return { decisions, threads, filters };
};

export const actions = {
	create: async ({ request, locals }) => {
		// Layout loads don't run for form actions, so check auth here
		if (!locals.user) redirect(303, '/login');

		const values = formValues(await request.formData());
		const parsed = decisionInputSchema.safeParse(values);
		if (!parsed.success) {
			return fail(400, { values, errors: z.flattenError(parsed.error).fieldErrors });
		}

		const decision = await createDecision(locals.user.id, parsed.data);
		if (!decision) return fail(400, { values, errors: { threadId: ['Thread not found'] } });
		redirect(303, `/decisions/${decision.id}`);
	}
} satisfies Actions;
