import { json } from '@sveltejs/kit';
import { allScopes } from '#lib/connections.js';
import { mcpAddress, siteOrigin } from '#lib/server/auth/oauth.js';
import type { RequestHandler } from './$types';

/** What /mcp is, and who signs people in to it (RFC 9728). */
export const GET: RequestHandler = ({ url }) =>
	json({
		resource: mcpAddress(url),
		resource_name: 'Sketchroad',
		authorization_servers: [siteOrigin(url)],
		scopes_supported: allScopes,
		bearer_methods_supported: ['header'],
		resource_documentation: `${siteOrigin(url)}/connect`
	});
