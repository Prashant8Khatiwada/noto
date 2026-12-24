import { z } from 'zod';

export const createThreadSchema = z.object({
	title: z.string().trim().min(1, 'Title is required').max(120),
	// kinds are no longer asked for; the column stays for old projects
	kind: z.enum(['LEARNING', 'PROJECT', 'CAREER', 'RESEARCH', 'PERSONAL']).default('PROJECT'),
	// a starting point from lib/templates.ts; empty = blank
	template: z
		.string()
		.max(40)
		.optional()
		.transform((v) => v || undefined),
	// or a roadmap of the user's to make it from; empty = none
	roadmap: z
		.union([z.literal(''), z.uuid()])
		.optional()
		.transform((v) => v || undefined),
	description: z
		.string()
		.trim()
		.max(500)
		.optional()
		.transform((v) => v || undefined)
});

export const editThreadSchema = z.object({
	title: z.string().trim().min(1, 'Title is required').max(120),
	description: z
		.string()
		.trim()
		.max(500)
		.optional()
		.transform((v) => v || null)
});

export const nextStepSchema = z.object({
	nextStep: z
		.string()
		.trim()
		.max(300)
		.transform((v) => v || null)
});
