import { buildDigest, renderDigest } from '#lib/server/digest.js';
import { requireUser } from '#lib/server/guard.js';
import { userToday } from '#lib/server/user-day.js';
import type { RequestHandler } from './$types';

// GET /settings/digest: today's digest email, as it would arrive
export const GET: RequestHandler = async ({ locals, cookies }) => {
	const user = requireUser(locals);
	const { html } = renderDigest(await buildDigest(user.id, userToday(cookies)), user.name);
	return new Response(html, {
		headers: {
			'content-type': 'text/html; charset=utf-8',
			'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
			'cache-control': 'no-store'
		}
	});
};
