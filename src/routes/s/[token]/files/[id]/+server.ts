import { error } from '@sveltejs/kit';
import { z } from 'zod';
import {
	attachmentById,
	fileVisibleIn,
	threadIdForToken
} from '#lib/server/repositories/sharing.js';
import { fileResponse } from '#lib/server/serve-file.js';
import type { RequestHandler } from './$types';

// GET /s/:token/files/:id: files the shared project links to, while the link is on
export const GET: RequestHandler = async ({ params }) => {
	const threadId = await threadIdForToken(params.token);
	if (!threadId || !z.uuid().safeParse(params.id).success) error(404, 'Not found');
	const file = (await fileVisibleIn(threadId, params.id)) ? await attachmentById(params.id) : null;
	const res = file && fileResponse(file, 'private, no-cache');
	if (!res) error(404, 'Not found');
	res.headers.set('referrer-policy', 'no-referrer');
	return res;
};
