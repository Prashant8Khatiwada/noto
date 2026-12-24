import { z } from 'zod';
import { MAX_LEVEL, MAX_LINES } from '#lib/outline.js';
import { MAX_STOPS } from '#lib/schemas/roadmap.js';

/** A roadmap as written in the editor. Lines that exist already have an id. */
export const ownRoadSchema = z.object({
	title: z.string().trim().min(1, 'Give the roadmap a name').max(120, 'The name is too long'),
	description: z.string().trim().max(2000, 'The description is too long'),
	/** the project it's shown in, when it's new */
	threadId: z.union([z.literal(''), z.uuid()]),
	/** the version that was open, so a change made elsewhere isn't overwritten */
	version: z.string().max(40),
	lines: z
		.array(
			z.object({
				id: z.uuid().optional(),
				level: z.number().int().min(0).max(MAX_LEVEL),
				title: z.string().trim().min(1).max(200, 'One of the lines is too long'),
				note: z.string().trim().max(3000, 'One of the explanations is too long')
			})
		)
		.min(1, 'Write at least one line')
		.max(MAX_LINES, `A roadmap holds up to ${MAX_LINES} lines`)
		.refine((l) => l.filter((x) => x.level === 0).length <= MAX_STOPS, {
			message: `A roadmap holds up to ${MAX_STOPS} stages. Put some of them under others.`
		})
});
export type OwnRoad = z.infer<typeof ownRoadSchema>;
