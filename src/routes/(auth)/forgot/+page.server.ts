import { fail, redirect } from '@sveltejs/kit';
import { credentialsSchema } from '#lib/schemas/auth.js';
import { resetReady } from '#lib/server/auth/reset.js';
import { enqueue, runDueJobs } from '#lib/server/jobs.js';
import { HOUR, hit, perIp, waitMessage } from '#lib/server/rate-limit.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (locals.user) redirect(303, '/account');
	return { ready: resetReady() };
};

export const actions = {
	default: async ({ request, getClientAddress }) => {
		if (!resetReady()) return fail(503, { email: '', error: 'This doesn’t work here yet.' });
		const typed = (await request.formData()).get('email');
		const ip = await hit(`reset:ip:${getClientAddress()}`, perIp(10), HOUR);
		if (!ip.ok)
			return fail(429, { email: '', error: `Too many tries. ${waitMessage(ip.retryAfter)}` });
		const parsed = credentialsSchema.shape.email.safeParse(typed);
		if (!parsed.success)
			return fail(400, {
				email: typeof typed === 'string' ? typed.slice(0, 200) : '',
				error: 'Enter a valid email'
			});
		// Whether there's an account is looked up by the job, after this answer: it's the
		// same, and takes as long, for every address. A few emails an hour, then none.
		if ((await hit(`reset:to:${parsed.data}`, 3, HOUR)).ok) {
			await enqueue('reset-email', { email: parsed.data });
			void runDueJobs(5).catch((e) => console.error('reset email', e));
		}
		return { sent: parsed.data };
	}
} satisfies Actions;
