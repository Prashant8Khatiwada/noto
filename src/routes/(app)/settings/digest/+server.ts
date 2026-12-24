import { buildDigest, renderDigest } from '#lib/server/digest.js';
import { requireUser } from '#lib/server/guard.js';
import { weekEmail } from '#lib/server/emails.js';
import { lookBack } from '#lib/server/repositories/look-back.js';
import { userTimeZone, userToday } from '#lib/server/user-day.js';
import type { RequestHandler } from './$types';

// GET /settings/digest: today's digest email, as it would arrive
export const GET: RequestHandler = async ({ locals, cookies, url }) => {
	const user = requireUser(locals);
	const today = userToday(cookies);
	// ?week: the look back at the last seven days
	const { html } = url.searchParams.has('week')
		? weekEmail(await lookBack(user.id, today, userTimeZone(cookies)), user.name)
		: renderDigest(await buildDigest(user.id, today), user.name);
	return new Response(html, {
		headers: {
			'content-type': 'text/html; charset=utf-8',
			'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
			'cache-control': 'no-store'
		}
	});
};
