import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { aiEndpoint } from '#lib/server/ai/endpoint.js';
import { suggestSteps } from '#lib/server/ai/features.js';
import { todoWithSteps } from '#lib/server/repositories/items.js';
import type { RequestHandler } from './$types';

/** Suggests checklist steps for a to-do. The user picks which to add. */
export const POST: RequestHandler = aiEndpoint(
	z.object({ id: z.uuid() }),
	async ({ userId, cfg, body }) => {
		const todo = await todoWithSteps(userId, body.id);
		if (!todo) error(404, 'To-do not found');
		const steps = await suggestSteps(cfg, {
			todo: todo.body,
			existing: todo.children.map((c) => c.body)
		});
		return { steps };
	}
);
