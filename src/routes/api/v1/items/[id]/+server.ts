import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { LOCKED } from '#lib/quiz.js';
import { apiUser, body, fail } from '#lib/server/api.js';
import { apiItem } from '#lib/server/repositories/api.js';
import { dayOf, setStatus } from '#lib/server/repositories/streak.js';
import type { RequestHandler } from './$types';

const id = z.uuid();

/** GET /api/v1/items/:id */
export const GET: RequestHandler = async (event) => {
	const userId = await apiUser(event);
	if (userId instanceof Response) return userId;
	const item = id.safeParse(event.params.id).success
		? await apiItem(userId, event.params.id)
		: null;
	return item ? json(item) : fail(404, 'Item not found');
};

const patchBody = z.object({
	status: z.enum(['open', 'done', 'dropped']),
	resolution: z.string().trim().max(2000).optional()
});

/** PATCH /api/v1/items/:id { status, resolution? }: tick off, drop or reopen a to-do or question. */
export const PATCH: RequestHandler = async (event) => {
	const userId = await apiUser(event);
	if (userId instanceof Response) return userId;
	if (!id.safeParse(event.params.id).success) return fail(404, 'Item not found');
	const b = patchBody.safeParse(await body(event.request));
	if (!b.success) return fail(400, b.error.issues[0].message);
	const status = b.data.status.toUpperCase() as 'OPEN' | 'DONE' | 'DROPPED';
	const { result } = await setStatus(
		userId,
		event.params.id,
		status,
		b.data.resolution || null,
		await dayOf(userId)
	);
	if (result === 'unanswered')
		return fail(400, 'A question needs its answer in resolution, or status dropped');
	if (result === 'locked') return fail(409, LOCKED);
	if (result === 'missing') return fail(404, 'Item not found (notes have no status)');
	return json(await apiItem(userId, event.params.id));
};
