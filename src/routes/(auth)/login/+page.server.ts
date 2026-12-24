import { fail, redirect } from '@sveltejs/kit';
import { clear, hit, MINUTE, peek, perIp, waitMessage } from '#lib/server/rate-limit.js';
import { safeNext } from '#lib/utils/next.js';
import type { Actions, PageServerLoad } from './$types';
import { db } from '#lib/server/db/client.js';
import { credentialsSchema } from '#lib/schemas/auth.js';
import { verifyPassword } from '#lib/server/auth/password.js';
import { generateToken, createSession, setSessionCookie } from '#lib/server/auth/session.js';

export const load: PageServerLoad = ({ locals, url }) => {
	const next = safeNext(url.searchParams.get('next'));
	if (locals.user) redirect(303, next ?? '/today');
	return { next };
};

export const actions = {
	default: async ({ request, cookies, getClientAddress, url }) => {
		const form = Object.fromEntries(await request.formData());
		const ip = await hit(`login:ip:${getClientAddress()}`, perIp(30), 15 * MINUTE);
		if (!ip.ok)
			return fail(429, { email: '', message: `Too many attempts. ${waitMessage(ip.retryAfter)}` });
		const parsed = credentialsSchema.safeParse(form);
		if (!parsed.success) {
			return fail(400, {
				email: typeof form.email === 'string' ? form.email : '',
				message: 'Invalid email or password'
			});
		}

		const { email, password } = parsed.data;
		// wrong passwords for one account: 10 per 15 minutes, then wait
		const failKey = `login:fail:${email}`;
		if ((await peek(failKey)) >= 10) {
			return fail(429, { email, message: 'Too many wrong passwords. Try again in 15 minutes.' });
		}
		const user = await db.user.findUnique({ where: { email } });
		if (!user || !(await verifyPassword(user.passwordHash, password))) {
			await hit(failKey, 10, 15 * MINUTE);
			return fail(400, { email, message: 'Invalid email or password' });
		}
		await clear(failKey);

		const token = generateToken();
		const session = await createSession(token, user.id, request.headers.get('user-agent'));
		setSessionCookie(cookies, token, session.expiresAt);

		redirect(303, safeNext(url.searchParams.get('next')) ?? '/today');
	}
} satisfies Actions;
