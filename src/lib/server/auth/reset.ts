import { dev } from '$app/env';
import { APP_URL } from '$app/env/private';
import { db } from '#lib/server/db/client.js';
import { resetEmail } from '#lib/server/emails.js';
import { emailReady, sendEmail } from '#lib/server/mailer.js';
import { clear } from '#lib/server/rate-limit.js';
import { hashPassword } from './password.js';
import { generateToken, hashToken } from './session.js';

// Choosing a new password over a link. The secret is only ever in the link: the database
// has its hash, and the job that sends it makes it, so it isn't in the queue either.

const HOUR = 60 * 60 * 1000;

/** The link's address comes from the settings, never from the request: that can be forged. */
export const resetReady = () => dev || (emailReady() && !!APP_URL);

/** A path that lets this person choose a password, once, within the hour. */
export async function makeResetLink(userId: string) {
	const token = generateToken();
	await db.passwordReset.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } });
	await db.passwordReset.create({
		data: { id: hashToken(token), userId, expiresAt: new Date(Date.now() + HOUR) }
	});
	return `/reset/${token}`;
}

/** Sends the link, if there is such an account. */
export async function sendReset(email: string) {
	const user = await db.user.findUnique({ where: { email }, select: { id: true } });
	if (!user) return;
	const link = await makeResetLink(user.id);
	if (dev && !emailReady()) {
		console.log(`No email is set up. The link to choose a new password: ${link}`);
		return;
	}
	const sent = await sendEmail({
		to: email,
		...resetEmail(`${APP_URL?.replace(/\/$/, '')}${link}`)
	});
	if (!sent.ok) throw new Error(sent.error);
}

export async function resetWorks(token: string) {
	const row = await db.passwordReset.findUnique({
		where: { id: hashToken(token) },
		select: { expiresAt: true }
	});
	return !!row && row.expiresAt > new Date();
}

/** Sets the password and signs out everywhere. Null if the link has been used or is too old. */
export async function resetPassword(token: string, password: string) {
	if (!(await resetWorks(token))) return null;
	const passwordHash = await hashPassword(password);
	const user = await db.$transaction(async (tx) => {
		const link = { id: hashToken(token), expiresAt: { gt: new Date() } };
		const row = await tx.passwordReset.findFirst({ where: link, select: { userId: true } });
		// of two at the same moment, one finds it gone
		if (!row || !(await tx.passwordReset.deleteMany({ where: link })).count) return null;
		await tx.passwordReset.deleteMany({ where: { userId: row.userId } });
		await tx.session.deleteMany({ where: { userId: row.userId } });
		await tx.connection.deleteMany({ where: { userId: row.userId } });
		return tx.user.update({
			where: { id: row.userId },
			data: { passwordHash },
			select: { id: true, email: true }
		});
	});
	// wrong tries from before don't count any more
	if (user) await clear(`login:fail:${user.email}`);
	return user;
}

/** Links sent before the email or the password was changed in Account. */
export const dropResets = (userId: string) => db.passwordReset.deleteMany({ where: { userId } });
