import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import { db } from '#lib/server/db/client.js';
import { credentialsSchema } from '#lib/schemas/auth.js';
import { verifyPassword } from '#lib/server/auth/password.js';
import { generateToken, createSession, setSessionCookie } from '#lib/server/auth/session.js';

export const load: PageServerLoad = ({ locals }) => {
    if (locals.user) redirect(303, '/today');
};

export const actions = {
    default: async ({ request, cookies }) => {
        const form = Object.fromEntries(await request.formData());
        const parsed = credentialsSchema.safeParse(form);
        if (!parsed.success) {
            return fail(400, {
                email: typeof form.email === 'string' ? form.email : '',
                message: 'Invalid email or password'
            });
        }

        const { email, password } = parsed.data;
        const user = await db.user.findUnique({ where: { email } });
        if (!user || !(await verifyPassword(user.passwordHash, password))) {
            return fail(400, { email, message: 'Invalid email or password' });
        }

        const token = generateToken();
        const session = await createSession(token, user.id);
        setSessionCookie(cookies, token, session.expiresAt);

        redirect(303, '/today');
    }
} satisfies Actions;