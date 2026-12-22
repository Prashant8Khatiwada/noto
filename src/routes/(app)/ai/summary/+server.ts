import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { db } from '#lib/server/db/client.js';
import { aiEndpoint } from '#lib/server/ai/endpoint.js';
import { timelineText, whereWasI } from '#lib/server/ai/features.js';
import { projectTimeline } from '#lib/server/repositories/timeline.js';
import { userTimeZone, userToday } from '#lib/server/user-day.js';
import type { RequestHandler } from './$types';

/** "Where was I?": a 3-line summary of a project's timeline. Not saved. */
export const POST: RequestHandler = aiEndpoint(
	z.object({ threadId: z.uuid() }),
	async ({ userId, cfg, body, event }) => {
		const thread = await db.thread.findFirst({
			where: { id: body.threadId, userId },
			select: { id: true, title: true, nextStep: true, createdAt: true }
		});
		if (!thread) error(404, 'Project not found');
		const { days } = await projectTimeline(userId, thread, userTimeZone(event.cookies), 'desc');
		const lines = await whereWasI(cfg, {
			title: thread.title,
			nextStep: thread.nextStep,
			timeline: timelineText(days),
			today: userToday(event.cookies)
		});
		return { lines };
	}
);
