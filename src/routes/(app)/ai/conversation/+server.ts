import { z } from 'zod';
import { conversationActionIds, MAX_CONVERSATION } from '#lib/conversations.js';
import { aiEndpoint } from '#lib/server/ai/endpoint.js';
import { sortConversation } from '#lib/server/ai/features.js';
import { userToday } from '#lib/server/user-day.js';
import type { RequestHandler } from './$types';

const body = z
	.object({
		text: z.string().trim().min(1).max(MAX_CONVERSATION),
		action: z.enum(conversationActionIds),
		custom: z.string().trim().max(1000).default('')
	})
	.refine((b) => b.action !== 'custom' || b.custom);

/** Turns a pasted conversation into a draft, for the user to check and save. */
export const POST: RequestHandler = aiEndpoint(body, async ({ cfg, body, event }) => ({
	draft: await sortConversation(cfg, { ...body, today: userToday(event.cookies) })
}));
