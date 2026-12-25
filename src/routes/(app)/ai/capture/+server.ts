import { z } from 'zod';
import { aiEndpoint } from '#lib/server/ai/endpoint.js';
import { smartCapture } from '#lib/server/ai/features.js';
import { threadOptions } from '#lib/server/repositories/thread.js';
import { userToday } from '#lib/server/user-day.js';
import { isDay } from '#lib/utils/day.js';
import type { RequestHandler } from './$types';

const body = z.object({
	text: z.string().trim().min(1).max(2000),
	day: z.string().optional()
});

/** Rewrites a messy capture in Sketchroad's syntax, for the user to check and save. */
export const POST: RequestHandler = aiEndpoint(body, async ({ userId, cfg, body, event }) => {
	const today = body.day && isDay(body.day) ? body.day : userToday(event.cookies);
	const projects = await threadOptions(userId);
	return { text: await smartCapture(cfg, { text: body.text, today, projects }) };
});
