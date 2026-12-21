import { z } from 'zod';
import { LOOP_KINDS } from './open-loop.js';

export const createThreadSchema = z.object({
	title: z.string().trim().min(1, 'Title is required').max(120),
	kind: z.enum(['LEARNING', 'PROJECT', 'CAREER', 'RESEARCH', 'PERSONAL']),
	description: z
		.string()
		.trim()
		.max(500)
		.optional()
		.transform((v) => v || undefined)
});

export const nextStepSchema = z.object({
	nextStep: z
		.string()
		.trim()
		.max(300)
		.transform((v) => v || null)
});

export const createEntrySchema = z.object({
	body: z.string().trim().min(1, 'Write something').max(20000),
	kind: z.enum(['NOTE', 'DISCOVERY', 'DECISION', 'LINK']).default('NOTE')
});

export const createLoopSchema = z.object({
	title: z.string().trim().min(1, 'Title is required').max(200),
	kind: z.enum(LOOP_KINDS).default('QUESTION')
});
