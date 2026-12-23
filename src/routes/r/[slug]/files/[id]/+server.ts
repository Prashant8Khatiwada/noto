import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { publicFile } from '#lib/server/repositories/published.js';
import { fileResponse } from '#lib/server/serve-file.js';
import type { RequestHandler } from './$types';

// GET /r/:slug/files/:id: files shown on a published roadmap, while it is public
export const GET: RequestHandler = async ({ params }) => {
	if (!z.uuid().safeParse(params.id).success) error(404, 'Not found');
	const file = await publicFile(params.slug, params.id);
	const res = file && fileResponse(file, 'private, no-cache');
	if (!res) error(404, 'Not found');
	return res;
};
