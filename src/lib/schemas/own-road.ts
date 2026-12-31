import { z } from 'zod';
import { categorySchema } from '#lib/categories.js';
import { MAX_DOC } from '#lib/docs.js';
import { MAX_LEVEL, MAX_LINES } from '#lib/outline.js';
import { isRoadIcon } from '#lib/road-icons.js';
import { quizSchema } from '#lib/quiz.js';
import { MAX_STOPS } from '#lib/schemas/roadmap.js';

/** A roadmap as written in the editor. Lines that exist already have an id. */
export const ownRoadSchema = z.object({
	title: z.string().trim().min(1, 'Give the roadmap a name').max(120, 'The name is too long'),
	description: z.string().trim().max(2000, 'The description is too long'),
	category: categorySchema,
	/** the project it's drawn for, when it's new; empty makes one */
	threadId: z.union([z.literal(''), z.uuid()]),
	/** the version that was open, so a change made elsewhere isn't overwritten */
	version: z.string().max(40),
	/** the lines that were there when it was opened: only those can have been removed */
	seen: z.array(z.uuid()).max(2000).default([]),
	lines: z
		.array(
			z.object({
				id: z.uuid().optional(),
				/** a to-do of the project that's put on the road */
				item: z.uuid().optional(),
				level: z.number().int().min(0).max(MAX_LEVEL),
				kind: z.enum(['STEP', 'LINK', 'QUESTION', 'CHOICE']).default('STEP'),
				title: z.string().trim().min(1).max(200, 'One of the lines is too long'),
				url: z
					.union(
						[
							z.literal(''),
							z
								.url({ protocol: /^https?$/, error: 'One of the links isn’t a web address' })
								.max(2000)
						],
						{
							error: 'One of the links isn’t a web address'
						}
					)
					.default(''),
				note: z.string().trim().max(MAX_DOC, 'One of the texts is too long'),
				label: z.string().trim().max(40, 'What’s written above a stop is too long').default(''),
				icon: z
					.string()
					.refine((v) => !v || isRoadIcon(v), { message: 'Unknown icon' })
					.default(''),
				/** of a stop; left out, it stays as it is */
				quiz: quizSchema.optional(),
				quizMust: z.boolean().optional()
			})
		)
		.min(1, 'Write at least one line')
		.max(MAX_LINES, `A roadmap holds up to ${MAX_LINES} lines`)
		.refine((l) => l.filter((x) => x.level === 0).length <= MAX_STOPS, {
			message: `A roadmap holds up to ${MAX_STOPS} stops. Put some of them into others.`
		})
});
export type OwnRoad = z.infer<typeof ownRoadSchema>;
