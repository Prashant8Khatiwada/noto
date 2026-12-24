import { fail, redirect } from '@sveltejs/kit';
import { HOUR, hit, perIp, waitMessage } from '#lib/server/rate-limit.js';
import { safeNext } from '#lib/utils/next.js';
import type { Actions, PageServerLoad } from './$types';
import { db } from '#lib/server/db/client.js';
import { isTaken } from '#lib/server/db/taken.js';
import { registerSchema } from '#lib/schemas/auth.js';
import { hashPassword } from '#lib/server/auth/password.js';
import { generateToken, createSession, setSessionCookie } from '#lib/server/auth/session.js';

export const load: PageServerLoad = ({ locals, url }) => {
	const next = safeNext(url.searchParams.get('next'));
	if (locals.user) redirect(303, next ?? '/today');
	return { next };
};

export const actions = {
	default: async ({ request, cookies, getClientAddress, url }) => {
		const form = Object.fromEntries(await request.formData());
		const ip = await hit(`register:ip:${getClientAddress()}`, perIp(10), HOUR);
		if (!ip.ok) {
			return fail(429, {
				name: '',
				email: '',
				errors: {
					name: undefined as string[] | undefined,
					email: [`Too many new accounts from here. ${waitMessage(ip.retryAfter)}`],
					password: undefined as string[] | undefined
				}
			});
		}
		const parsed = registerSchema.safeParse(form);
		if (!parsed.success) {
			return fail(400, {
				name: typeof form.name === 'string' ? form.name : '',
				email: typeof form.email === 'string' ? form.email : '',
				errors: parsed.error.flatten().fieldErrors
			});
		}

		const { name, email, password } = parsed.data;
		const taken = () =>
			fail(400, {
				name,
				email,
				errors: {
					name: undefined as string[] | undefined,
					email: ['Email already registered'],
					password: undefined as string[] | undefined
				}
			});
		if (await db.user.findUnique({ where: { email } })) return taken();
		const passwordHash = await hashPassword(password);
		const user = await db.user.create({ data: { name, email, passwordHash } }).catch((e) => {
			if (isTaken(e)) return null; // registered twice at the same moment
			throw e;
		});
		if (!user) return taken();
		const token = generateToken();
		const session = await createSession(token, user.id, request.headers.get('user-agent'));
		setSessionCookie(cookies, token, session.expiresAt);

		redirect(303, safeNext(url.searchParams.get('next')) ?? '/today');
	}
} satisfies Actions;
