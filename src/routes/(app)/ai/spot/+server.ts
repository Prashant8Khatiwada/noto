import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { db } from '#lib/server/db/client.js';
import { aiEndpoint } from '#lib/server/ai/endpoint.js';
import { spotDecisions } from '#lib/server/ai/features.js';
import { projectNotes } from '#lib/server/repositories/items.js';
import type { RequestHandler } from './$types';

/** Points out notes that read like decisions or open questions. The user acts on each. */
export const POST: RequestHandler = aiEndpoint(
	z.object({ threadId: z.uuid() }),
	async ({ userId, cfg, body }) => {
		const owns = await db.thread.count({ where: { id: body.threadId, userId } });
		if (!owns) error(404, 'Project not found');
		const notes = await projectNotes(userId, body.threadId);
		const found = await spotDecisions(cfg, notes);
		const byId = new Map(notes.map((n) => [n.id, n.body]));
		return { suggestions: found.map((s) => ({ ...s, body: byId.get(s.id) ?? '' })) };
	}
);
