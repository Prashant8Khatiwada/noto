import { error } from '@sveltejs/kit';
import { z } from 'zod';
import { aiEndpoint } from '#lib/server/ai/endpoint.js';
import { smallerSteps } from '#lib/server/ai/features.js';
import { ownRoad } from '#lib/server/repositories/roadmaps.js';
import type { RequestHandler } from './$types';

/** Stuck at a stop: two or three small steps to get going again. Nothing is saved. */
export const POST: RequestHandler = aiEndpoint(
	z.object({
		road: z.uuid(),
		stop: z.uuid(),
		/** what's in the way, in their words */
		why: z.string().trim().max(500),
		/** suggested before, and not it */
		not: z.array(z.string().max(300)).max(12)
	}),
	async ({ userId, cfg, body }) => {
		const road = await ownRoad(userId, body.road);
		const stop = road?.stages.find((s) => s.id === body.stop);
		if (!road || !stop) error(404, 'That stop is gone. Reload the page.');
		return { steps: await smallerSteps(cfg, { road, stop, why: body.why, not: body.not }) };
	}
);
