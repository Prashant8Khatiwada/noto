import { json } from '@sveltejs/kit';
import { allScopes } from '#lib/connections.js';
import { siteOrigin } from '#lib/server/auth/oauth.js';
import type { RequestHandler } from './$types';

/** Where and how to sign in, for apps that connect to /mcp (RFC 8414). */
export const GET: RequestHandler = ({ url }) => {
	const at = siteOrigin(url);
	return json({
		issuer: at,
		authorization_endpoint: `${at}/oauth/authorize`,
		token_endpoint: `${at}/oauth/token`,
		registration_endpoint: `${at}/oauth/register`,
		revocation_endpoint: `${at}/oauth/revoke`,
		scopes_supported: allScopes,
		response_types_supported: ['code'],
		response_modes_supported: ['query'],
		grant_types_supported: ['authorization_code', 'refresh_token'],
		code_challenge_methods_supported: ['S256'],
		token_endpoint_auth_methods_supported: ['none'],
		revocation_endpoint_auth_methods_supported: ['none'],
		authorization_response_iss_parameter_supported: true,
		service_documentation: `${at}/connect`
	});
};
