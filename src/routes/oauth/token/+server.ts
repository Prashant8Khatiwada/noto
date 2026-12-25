import { fields, refuse, reply } from '#lib/server/auth/oauth-reply.js';
import { readResource, useCode, useRefresh } from '#lib/server/auth/oauth.js';
import type { RequestHandler } from './$types';

/** POST /oauth/token: a code, or a refresh token, for new tokens. */
export const POST: RequestHandler = async ({ request, url }) => {
	const field = await fields(request);
	if (!field) return refuse('invalid_request', 'Send a form, each field once');
	const clientId = field('client_id');
	if (!clientId) return refuse('invalid_client', 'client_id is missing', 401);
	if (!readResource(url, field('resource')))
		return refuse('invalid_target', 'These tokens are only for /mcp');

	const type = field('grant_type');
	if (type !== 'authorization_code' && type !== 'refresh_token')
		return refuse('unsupported_grant_type', 'authorization_code or refresh_token');
	const tokens =
		type === 'refresh_token'
			? await useRefresh(field('refresh_token'), clientId)
			: await useCode({
					code: field('code'),
					clientId,
					redirectUri: field('redirect_uri'),
					verifier: field('code_verifier')
				});
	return tokens ? reply(tokens) : refuse('invalid_grant', 'Used, expired or not yours');
};
