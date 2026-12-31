import { z } from 'zod';
import { MIXES, type Mix } from '#lib/quiz.js';
import { aiEndpoint } from '#lib/server/ai/endpoint.js';
import { writeQuiz } from '#lib/server/ai/features.js';
import type { RequestHandler } from './$types';

/** Questions for the quiz of one or more stops, as they stand in the editor. Nothing is saved. */
export const POST: RequestHandler = aiEndpoint(
	z.object({
		road: z.string().max(200),
		stops: z
			.array(
				z.object({
					number: z.number().int().min(1),
					title: z.string().max(300),
					text: z.string().max(20_000)
				})
			)
			.min(1)
			.max(20),
		count: z.number().int().min(1).max(8),
		mix: z.enum(Object.keys(MIXES) as [Mix, ...Mix[]])
	}),
	async ({ cfg, body }) => ({ made: await writeQuiz(cfg, body) })
);
