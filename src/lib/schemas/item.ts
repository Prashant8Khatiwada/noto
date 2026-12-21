import { z } from 'zod';
import { isDay } from '#lib/utils/day.js';

// Must match the ItemType / ItemStatus enums in prisma/schema.prisma
export const ITEM_TYPES = ['NOTE', 'TODO', 'LOOP'] as const;
export const ITEM_STATUSES = ['OPEN', 'DONE', 'DROPPED'] as const;

const id = z.uuid('Missing item');

export const captureSchema = z.object({
	text: z.string().trim().min(1, 'Write something first').max(20000),
	// the project the bar was opened in, used when the text has no #tag
	threadId: z.union([z.literal('').transform(() => undefined), z.uuid()]).optional()
});

export const statusSchema = z.object({
	id,
	status: z.enum(ITEM_STATUSES),
	resolution: z
		.string()
		.trim()
		.max(2000)
		.optional()
		.transform((v) => v || null)
});

export const moveSchema = z.object({
	id,
	// '' = someday
	day: z
		.string()
		.refine((v) => v === '' || isDay(v), 'Invalid date')
		.transform((v) => v || null)
});

export const addStepSchema = z.object({
	parentId: id,
	body: z.string().trim().min(1, 'Write the step first').max(500)
});

export const idSchema = z.object({ id });
