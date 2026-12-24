import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { hashPassword, verifyPassword } from '#lib/server/auth/password.js';
import { dropResets } from '#lib/server/auth/reset.js';
import { clearSessionCookie, invalidateOtherSessions } from '#lib/server/auth/session.js';
import { requireUser } from '#lib/server/guard.js';
import { HOUR, hit, waitMessage } from '#lib/server/rate-limit.js';
import {
	deleteAccount,
	listSessions,
	passwordHashOf,
	revokeSession,
	setPasswordHash,
	updateProfile,
	usage
} from '#lib/server/repositories/account.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, locals }) => {
	const { user } = await parent();
	const [sessions, used] = await Promise.all([
		listSessions(user.id, locals.sessionToken),
		usage(user.id)
	]);
	return { sessions, usage: used };
};

const email = z.string().trim().toLowerCase().email('Enter a valid email').max(200);
const profileSchema = z.object({
	name: z.string().trim().min(1, 'Enter your name').max(100, 'Name is too long'),
	email,
	currentPassword: z.string().max(128).optional()
});
const passwordSchema = z
	.object({
		currentPassword: z.string().min(1, 'Enter your current password').max(128),
		newPassword: z.string().min(8, 'At least 8 characters').max(128),
		confirm: z.string()
	})
	.refine((v) => v.newPassword === v.confirm, { message: "The new passwords don't match" });

/** Checks the password, at most 10 wrong tries an hour. Returns an error message or null. */
async function checkPassword(userId: string, password: string | undefined) {
	const tries = await hit(`password:${userId}`, 10, HOUR);
	if (!tries.ok) return `Too many tries. ${waitMessage(tries.retryAfter)}`;
	if (!password || !(await verifyPassword(await passwordHashOf(userId), password)))
		return 'That password is not right';
	return null;
}

export const actions = {
	profile: async ({ request, locals }) => {
		const user = requireUser(locals);
		const parsed = profileSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { profileError: parsed.error.issues[0].message });
		const { name, email: newEmail, currentPassword } = parsed.data;
		// changing the email signs you in with it from now on: confirm with the password
		if (newEmail !== user.email) {
			const wrong = await checkPassword(user.id, currentPassword);
			if (wrong) return fail(400, { profileError: wrong, needPassword: true });
		}
		if (!(await updateProfile(user.id, { name, email: newEmail })))
			return fail(400, { profileError: 'That email is already used by another account' });
		if (newEmail !== user.email) await dropResets(user.id);
		return { profileSaved: true };
	},

	password: async ({ request, locals }) => {
		const user = requireUser(locals);
		const parsed = passwordSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { passwordError: parsed.error.issues[0].message });
		const wrong = await checkPassword(user.id, parsed.data.currentPassword);
		if (wrong) return fail(400, { passwordError: wrong });
		await setPasswordHash(user.id, await hashPassword(parsed.data.newPassword));
		await dropResets(user.id);
		// anyone else signed in with the old password is signed out
		const signedOut = locals.sessionToken
			? await invalidateOtherSessions(user.id, locals.sessionToken)
			: 0;
		return { passwordSaved: true, signedOut };
	},

	revoke: async ({ request, locals }) => {
		const user = requireUser(locals);
		const handle = z
			.string()
			.regex(/^[0-9a-f]{16}$/)
			.safeParse((await request.formData()).get('handle'));
		if (!handle.success || !(await revokeSession(user.id, handle.data, locals.sessionToken)))
			return fail(404, { sessionError: 'That session is already gone' });
		return { revoked: true };
	},

	revokeOthers: async ({ locals }) => {
		const user = requireUser(locals);
		if (!locals.sessionToken) return fail(400, { sessionError: 'Not signed in' });
		return { signedOut: await invalidateOtherSessions(user.id, locals.sessionToken) };
	},

	deleteAccount: async ({ request, locals, cookies }) => {
		const user = requireUser(locals);
		const password = (await request.formData()).get('password');
		const wrong = await checkPassword(user.id, typeof password === 'string' ? password : '');
		if (wrong) return fail(400, { deleteError: wrong });
		await deleteAccount(user.id);
		clearSessionCookie(cookies);
		redirect(303, '/register?deleted=1');
	}
} satisfies Actions;
