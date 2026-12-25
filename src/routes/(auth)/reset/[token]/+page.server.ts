import { fail, redirect } from '@sveltejs/kit';
import { newPasswordSchema } from '#lib/schemas/auth.js';
import { resetPassword, resetWorks } from '#lib/server/auth/reset.js';
import { createSession, generateToken, setSessionCookie } from '#lib/server/auth/session.js';
import { hit, MINUTE, perIp } from '#lib/server/rate-limit.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params, setHeaders }) => {
	// the address is the secret
	setHeaders({
		'x-robots-tag': 'noindex, nofollow',
		'referrer-policy': 'same-origin',
		'cache-control': 'private, no-store'
	});
	return { works: await resetWorks(params.token) };
};

export const actions = {
	default: async ({ params, request, cookies, getClientAddress }) => {
		if (!(await hit(`reset:set:${getClientAddress()}`, perIp(20), 15 * MINUTE)).ok)
			return fail(429, { error: 'Too many tries. Wait a few minutes.' });
		const parsed = newPasswordSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { error: parsed.error.issues[0].message });
		const user = await resetPassword(params.token, parsed.data.password);
		if (!user) return fail(410, { error: 'This link has been used, or it’s too old.' });
		const token = generateToken();
		const session = await createSession(token, user.id, request.headers.get('user-agent'));
		setSessionCookie(cookies, token, session.expiresAt);
		redirect(303, '/today');
	}
} satisfies Actions;
