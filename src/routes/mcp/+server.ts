import { json, type RequestHandler } from '@sveltejs/kit';
import { API_LIMIT } from '#lib/server/api.js';
import { connectionOf, mcpAddress, siteOrigin } from '#lib/server/auth/oauth.js';
import { VERSIONS, answer, missingScope } from '#lib/server/mcp/server.js';
import { MINUTE, hit } from '#lib/server/rate-limit.js';

// /mcp: where ChatGPT, Claude and other assistants connect (docs/connect.md).
// Only a connection's access token counts here, never the login cookie.

const MAX_BODY = 512 * 1024;
const PAGES =
	/^https:\/\/(claude\.(ai|com)|chatgpt\.com)$|^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

const no = (status: number, error: string, headers?: Record<string, string>) =>
	json({ jsonrpc: '2.0', id: null, error: { code: -32000, message: error } }, { status, headers });

/** How an app finds out where to sign in, or that it needs to ask for more. */
const challenge = (url: URL, rest: string) =>
	`Bearer resource_metadata="${siteOrigin(url)}/.well-known/oauth-protected-resource/mcp", ${rest}`;

const signIn = async (request: Request, url: URL) => {
	const token = /^Bearer\s+(\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1];
	const who = token ? await connectionOf(token, mcpAddress(url)) : null;
	if (who) return who;
	const rest = `scope="read write"${token ? ', error="invalid_token"' : ''}`;
	return no(401, 'Connect to Sketchroad first', { 'www-authenticate': challenge(url, rest) });
};

export const POST: RequestHandler = async ({ request, url }) => {
	const origin = request.headers.get('origin');
	if (origin && origin !== siteOrigin(url) && !PAGES.test(origin))
		return no(403, 'Not from this page');
	const who = await signIn(request, url);
	if (who instanceof Response) return who;

	const limit = await hit(`mcp:${who.id}`, API_LIMIT, MINUTE);
	if (!limit.ok) {
		const s = String(Math.ceil(limit.retryAfter / 1000));
		return no(429, `Too many requests. Try again in ${s}s.`, { 'retry-after': s });
	}
	const version = request.headers.get('mcp-protocol-version');
	if (version && !VERSIONS.includes(version))
		return no(400, `Protocol versions here: ${VERSIONS.join(', ')}`);

	const text = await request.text();
	if (text.length > MAX_BODY) return no(413, 'That is too much at once');
	let body: unknown;
	try {
		body = JSON.parse(text);
	} catch {
		return json(
			{ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'Not JSON' } },
			{ status: 400 }
		);
	}

	// the oldest version sends several at once
	const many = Array.isArray(body);
	const messages: unknown[] = Array.isArray(body) ? body : [body];
	if (!messages.length || messages.length > 20) return no(400, 'Send 1 to 20 messages');
	for (const m of messages) {
		const scope = missingScope(m, who.scopes);
		if (scope)
			return no(403, `This connection may not ${scope}`, {
				'www-authenticate': challenge(url, `error="insufficient_scope", scope="read write"`)
			});
	}
	const answers = [];
	for (const m of messages) {
		const a = await answer(m, { userId: who.userId, origin: siteOrigin(url) });
		if (a) answers.push(a);
	}
	if (!answers.length) return new Response(null, { status: 202 });
	return json(many ? answers : answers[0], { headers: { 'cache-control': 'no-store' } });
};

/** No stream and no session here: only POST. */
const only: RequestHandler = async ({ request, url }) => {
	const who = await signIn(request, url);
	return who instanceof Response ? who : no(405, 'Only POST', { allow: 'POST' });
};
export const GET = only;
export const DELETE = only;
