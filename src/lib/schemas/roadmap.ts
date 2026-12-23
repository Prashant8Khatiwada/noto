import { z } from 'zod';

export const MAX_STOPS = 80;

/** A roadmap as the user arranged it: to-dos that exist (id) and new ones (text), in order. */
export const saveRoadSchema = z.object({
	target: z.union([z.literal('new'), z.uuid()]),
	title: z.string().trim().max(120),
	stops: z
		.array(
			z.object({ id: z.uuid().optional(), text: z.string().trim().min(1).max(500).catch('To-do') })
		)
		.max(MAX_STOPS, `A roadmap holds up to ${MAX_STOPS} stops`),
	/** also bring the open questions / sticky notes that are in no project */
	questions: z.boolean(),
	notes: z.boolean()
});
export type SaveRoad = z.infer<typeof saveRoadSchema>;
