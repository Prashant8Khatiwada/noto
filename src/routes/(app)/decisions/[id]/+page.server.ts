import { error, fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import {
	consequencesSchema,
	decisionIdSchema,
	decisionInputSchema
} from '#lib/schemas/decision.js';
import {
	getDecision,
	getSupersessionChain,
	reverseDecision,
	setConsequences,
	supersedeDecision,
	updateDecision
} from '#lib/server/repositories/decisions.js';
import { threadOptions } from '#lib/server/repositories/open-loops.js';
import { formValues } from '#lib/utils/form.js';
import type { Actions, PageServerLoad } from './$types';

// A malformed id would make Postgres throw on the uuid column, so 404 it early
function decisionId(id: string) {
	const parsed = decisionIdSchema.safeParse(id);
	if (!parsed.success) error(404, 'Decision not found');
	return parsed.data;
}

// Layout loads don't run for form actions, so every action checks auth itself
function requireUser(locals: App.Locals) {
	if (!locals.user) redirect(303, '/login');
	return locals.user;
}

export const load: PageServerLoad = async ({ parent, params }) => {
	const { user } = await parent();
	const id = decisionId(params.id);
	const [decision, chain, threads] = await Promise.all([
		getDecision(user.id, id),
		getSupersessionChain(user.id, id),
		threadOptions(user.id)
	]);
	if (!decision) error(404, 'Decision not found');
	return { decision, chain, threads };
};

export const actions = {
	update: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const values = formValues(await request.formData());
		const parsed = decisionInputSchema.safeParse(values);
		if (!parsed.success) {
			return fail(400, {
				form: 'edit' as const,
				values,
				errors: z.flattenError(parsed.error).fieldErrors
			});
		}
		if (!(await updateDecision(user.id, decisionId(params.id), parsed.data))) {
			return fail(404, { form: 'edit' as const, values, errors: { threadId: ['Not found'] } });
		}
		return { saved: 'edit' as const };
	},

	consequences: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const parsed = consequencesSchema.safeParse(formValues(await request.formData()));
		if (!parsed.success) {
			return fail(400, { form: 'consequences' as const, message: parsed.error.issues[0].message });
		}
		if (!(await setConsequences(user.id, decisionId(params.id), parsed.data.consequences))) {
			error(404, 'Decision not found');
		}
		return { saved: 'consequences' as const };
	},

	reverse: async ({ locals, params }) => {
		const user = requireUser(locals);
		if (!(await reverseDecision(user.id, decisionId(params.id)))) {
			return fail(400, {
				form: 'status' as const,
				message: 'Only active decisions can be reversed'
			});
		}
	},

	supersede: async ({ request, locals, params }) => {
		const user = requireUser(locals);
		const values = formValues(await request.formData());
		const parsed = decisionInputSchema.safeParse(values);
		if (!parsed.success) {
			return fail(400, {
				form: 'supersede' as const,
				values,
				errors: z.flattenError(parsed.error).fieldErrors
			});
		}
		const created = await supersedeDecision(user.id, decisionId(params.id), parsed.data);
		if (!created) {
			return fail(400, {
				form: 'supersede' as const,
				values,
				errors: { title: ['Only your active decisions can be superseded'] }
			});
		}
		redirect(303, `/decisions/${created.id}`);
	}
} satisfies Actions;
