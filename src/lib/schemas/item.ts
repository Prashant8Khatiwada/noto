import { z } from 'zod';
import { MAX_DOC, TOO_LONG } from '#lib/docs.js';
import { readTags } from '#lib/reference.js';
import { STICKY_COLORS } from '#lib/sticky.js';
import { isDay } from '#lib/utils/day.js';

// Must match the ItemType / ItemStatus enums in prisma/schema.prisma
export const ITEM_TYPES = ['NOTE', 'TODO', 'LOOP'] as const;
export const ITEM_STATUSES = ['OPEN', 'DONE', 'DROPPED'] as const;

const id = z.uuid('Missing item');

export const captureSchema = z.object({
	text: z.string().trim().min(1, 'Write something first').max(MAX_DOC, TOO_LONG),
	// the project the bar was opened in, used when the text has no #tag
	threadId: z.union([z.literal('').transform(() => undefined), z.uuid()]).optional(),
	// '1' = a long text that was pasted: one note, not one for each line
	whole: z
		.string()
		.optional()
		.transform((v) => v === '1'),
	// the day page the bar was used on, when it isn't today
	day: z
		.string()
		.optional()
		.transform((v) => (v && isDay(v) ? v : undefined))
});

export const fileSchema = z.object({
	id,
	// '' = no project
	threadId: z.union([z.literal('').transform(() => null), z.uuid()])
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

export const replySchema = z.object({
	parentId: id,
	body: z.string().trim().min(1, 'Write the reply first').max(20000)
});

export const saveNoteSchema = z
	.object({
		// '' = a new note
		id: z.union([z.literal(''), z.uuid()]),
		threadId: z.union([z.literal('').transform(() => null), z.uuid()]),
		title: z.string().trim().max(200),
		text: z.string().trim().max(MAX_DOC, TOO_LONG),
		tags: z
			.string()
			.max(400)
			.transform(readTags)
			.refine((t) => t !== null, 'Tags start with a letter: letters, numbers and - only'),
		// a new note for a line of a road
		node: z.union([z.literal('').transform(() => undefined), z.uuid()]).optional()
	})
	.refine((n) => n.title || n.text, 'Write something first');

/** A note on a line of a road, or off it. */
export const attachSchema = z.object({ id, node: z.uuid(), on: z.enum(['1', '0']) });

export const roadSchema = z.object({ id, on: z.enum(['1', '0']) });

/** A sticky note: its text exactly as written, on coloured paper. */
export const stickySchema = z.object({
	// '' = a new note
	id: z.union([z.literal(''), z.uuid()]),
	// a form post turns every line break into \r\n
	text: z
		.string()
		.transform((s) => s.replace(/\r\n?/g, '\n'))
		.pipe(z.string().trim().min(1, 'Write something first').max(MAX_DOC, TOO_LONG)),
	color: z.enum(STICKY_COLORS)
});

/** What a line says, changed where it stands. */
export const editSchema = z.object({
	id,
	body: z
		.string()
		.transform((s) => s.replace(/\r\n?/g, '\n'))
		.pipe(z.string().trim().min(1, 'Write something first').max(MAX_DOC, TOO_LONG))
});

export const convertSchema = z.object({ id, type: z.enum(['TODO', 'LOOP']) });

/** The ids of open loops a decision settles (checkboxes named "closes"). */
export const closesSchema = z.array(z.uuid()).max(100);

export const idSchema = z.object({ id });
