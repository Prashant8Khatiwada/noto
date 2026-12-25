import { z } from 'zod';
import { appAt } from '#lib/connections.js';
import { refuse, reply } from '#lib/server/auth/oauth-reply.js';
import { registerClient } from '#lib/server/auth/oauth.js';
import { HOUR, hit, perIp } from '#lib/server/rate-limit.js';
import type { RequestHandler } from './$types';

const schema = z.object({
	redirect_uris: z.array(z.string().max(500)).min(1).max(10),
	client_name: z.string().trim().max(200).optional()
});

/** POST /oauth/register: an app introduces itself (RFC 7591). It gets an id, never a secret. */
export const POST: RequestHandler = async ({ request, getClientAddress }) => {
	// everybody's Claude comes from the same few addresses, so this is a high limit
	const limit = await hit(`oauth:register:${getClientAddress()}`, perIp(300), HOUR);
	if (!limit.ok) return refuse('temporarily_unavailable', 'Too many registrations', 429);
	const parsed = schema.safeParse(await request.json().catch(() => null));
	if (!parsed.success)
		return refuse('invalid_client_metadata', 'Send JSON with redirect_uris, up to 10');
	const { redirect_uris, client_name } = parsed.data;
	if (!redirect_uris.every(appAt))
		return refuse(
			'invalid_redirect_uri',
			'Sketchroad connects to ChatGPT, Claude, and programs on your own computer (http://localhost)'
		);
	const client = await registerClient((client_name || 'An app').slice(0, 60), redirect_uris);
	return reply(
		{
			client_id: client.id,
			client_id_issued_at: Math.floor(client.createdAt.getTime() / 1000),
			client_name: client.name,
			redirect_uris,
			grant_types: ['authorization_code', 'refresh_token'],
			response_types: ['code'],
			token_endpoint_auth_method: 'none'
		},
		201
	);
};
