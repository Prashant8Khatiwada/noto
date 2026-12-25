import { fields, refuse, reply } from '#lib/server/auth/oauth-reply.js';
import { endByToken } from '#lib/server/auth/oauth.js';
import type { RequestHandler } from './$types';

/** POST /oauth/revoke: the app signs out (RFC 7009). The same answer for a token it never had. */
export const POST: RequestHandler = async ({ request }) => {
	const field = await fields(request);
	if (!field?.('token')) return refuse('invalid_request', 'token is missing');
	const clientId = field('client_id');
	if (/^[0-9a-f-]{36}$/i.test(clientId)) await endByToken(field('token'), clientId);
	return reply({});
};
