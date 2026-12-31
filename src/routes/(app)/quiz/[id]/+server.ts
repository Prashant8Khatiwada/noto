import { error, json } from '@sveltejs/kit';
import { z } from 'zod';
import { LOCKED } from '#lib/quiz.js';
import { requireUser } from '#lib/server/guard.js';
import { answer, quizFor } from '#lib/server/repositories/quiz.js';
import { stopFor } from '#lib/server/repositories/journal.js';
import { moveOn } from '#lib/server/repositories/streak.js';
import { userToday } from '#lib/server/user-day.js';
import type { RequestHandler } from './$types';

const GONE = 'That quiz is gone. Reload the page.';
const idOf = (id: string) => z.uuid().safeParse(id).data ?? error(404, GONE);

// GET /quiz/<stop>: the questions, without the answers one hasn't earned yet
export const GET: RequestHandler = async ({ locals, params }) => {
	const user = requireUser(locals);
	const quiz = await quizFor(user.id, idOf(params.id));
	if (!quiz) error(404, GONE);
	const at = await stopFor(user.id, quiz.id);
	return json({ ...quiz, canWrite: !!at?.done && !at.page });
};

const question = z.string().max(16);
const bodySchema = z.union([
	z.object({ question, pick: z.number().int().min(0).max(20) }),
	z.object({ question, said: z.string().trim().min(1).max(4000) }),
	z.object({ question, got: z.boolean() })
]);
// POST /quiz/<stop>: one answer
export const POST: RequestHandler = async ({ locals, params, request, cookies }) => {
	const user = requireUser(locals);
	const parsed = bodySchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) error(400, 'Invalid input');
	const result = await answer(user.id, idOf(params.id), parsed.data);
	if (result === 'missing') error(404, GONE);
	if (result === 'locked') error(409, LOCKED);
	if (result.now) await moveOn(user.id, userToday(cookies));
	return json(result);
};
