import { json, type RequestEvent } from '@sveltejs/kit';
import { tokenOwner } from '#lib/server/repositories/api-tokens.js';
import { MINUTE, hit } from '#lib/server/rate-limit.js';

// The public API (/api/v1): a personal access token in the Authorization header,
// JSON in and out, errors as { error: "…" }, 120 requests a minute per token.

export const API_LIMIT = 120;

export const fail = (status: number, message: string, headers?: Record<string, string>) =>
	json({ error: message }, { status, headers });

/** The token's user id, or the JSON error response to send back (401 or 429). */
export async function apiUser(event: RequestEvent): Promise<string | Response> {
	const header = event.request.headers.get('authorization') ?? '';
	const token = /^Bearer\s+(\S+)$/i.exec(header)?.[1];
	const owner = token ? await tokenOwner(token) : null;
	if (!owner) return fail(401, 'Send a personal access token: Authorization: Bearer sketchroad_…');
	const limit = await hit(`api:${owner.tokenId}`, API_LIMIT, MINUTE);
	if (!limit.ok) {
		const s = Math.ceil(limit.retryAfter / 1000);
		return fail(429, `Too many requests. Try again in ${s}s.`, { 'retry-after': String(s) });
	}
	return owner.userId;
}

/** The JSON body, or null if it isn't JSON. */
export async function body(request: Request): Promise<unknown> {
	try {
		return await request.json();
	} catch {
		return null;
	}
}
