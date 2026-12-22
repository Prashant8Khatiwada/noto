import { json } from '@sveltejs/kit';
import { apiUser } from '#lib/server/api.js';
import { apiDecisions } from '#lib/server/repositories/api.js';
import type { RequestHandler } from './$types';

/** GET /api/v1/decisions?project=slug: newest first. */
export const GET: RequestHandler = async (event) => {
	const userId = await apiUser(event);
	if (userId instanceof Response) return userId;
	const project = event.url.searchParams.get('project') ?? undefined;
	return json({ decisions: await apiDecisions(userId, project) });
};
