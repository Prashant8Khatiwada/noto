import { json } from '@sveltejs/kit';
import { buildDigest, isEmpty, renderDigest } from '#lib/server/digest.js';
import { requireUser } from '#lib/server/guard.js';
import { userToday } from '#lib/server/user-day.js';
import type { RequestHandler } from './$types';

// GET /reminders: the day's summary line, for the browser notification
export const GET: RequestHandler = async ({ locals, cookies }) => {
	const user = requireUser(locals);
	const digest = await buildDigest(user.id, userToday(cookies));
	const count = digest.dueToday.length + digest.overdue.length + digest.revisit.length;
	return json({ count, subject: isEmpty(digest) ? '' : renderDigest(digest, null).subject });
};
