import { z } from 'zod';

// Must match the DecisionStatus enum in prisma/schema.prisma
export const DECISION_STATUSES = ['ACTIVE', 'SUPERSEDED', 'REVERSED'] as const;

// Empty inputs become null, so editing a field to blank clears it
const optionalText = (max: number) =>
	z
		.string()
		.trim()
		.max(max)
		.optional()
		.transform((v) => v || null);

// <input type="date"> sends 'YYYY-MM-DD' or ''
const optionalDate = z
	.string()
	.optional()
	.transform((v) => (v ? new Date(v) : null))
	.refine((d) => !d || !isNaN(d.getTime()), 'Invalid date');

// The thread <select> sends '' for "No thread"
const optionalThreadId = z
	.union([z.literal('').transform(() => null), z.uuid()])
	.optional()
	.transform((v) => v ?? null);

// Used for create, edit and supersede
export const decisionInputSchema = z.object({
	title: z.string().trim().min(1, 'Title is required').max(200),
	decision: z.string().trim().min(1, 'What did you decide?').max(2000),
	reasoning: z.string().trim().min(1, 'Why did you decide it?').max(5000),
	context: optionalText(5000),
	alternatives: optionalText(5000),
	threadId: optionalThreadId,
	revisitAt: optionalDate
});
export type DecisionInput = z.infer<typeof decisionInputSchema>;

export const consequencesSchema = z.object({
	consequences: optionalText(5000)
});

// .catch() means a garbage URL like ?status=banana falls back to the default
export const decisionFiltersSchema = z.object({
	status: z.enum([...DECISION_STATUSES, 'ALL']).catch('ACTIVE'),
	thread: z.uuid().optional().catch(undefined)
});

export const decisionIdSchema = z.uuid();
