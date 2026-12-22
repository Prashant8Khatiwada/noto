import { json } from '@sveltejs/kit';
import { apiUser } from '#lib/server/api.js';
import { apiProjects } from '#lib/server/repositories/api.js';
import type { RequestHandler } from './$types';

/** GET /api/v1/projects: most recently active first. */
export const GET: RequestHandler = async (event) => {
	const userId = await apiUser(event);
	if (userId instanceof Response) return userId;
	return json({ projects: await apiProjects(userId) });
};
