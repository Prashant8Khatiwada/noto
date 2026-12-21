import { z } from 'zod';

// Must match the OpenLoopKind / OpenLoopStatus enums in prisma/schema.prisma
export const LOOP_KINDS = ['QUESTION', 'FOLLOW_UP', 'TODO'] as const;
export const LOOP_STATUSES = ['OPEN', 'RESOLVED', 'DROPPED'] as const;

// .catch() means a garbage URL like ?status=banana falls back to the default
export const loopFiltersSchema = z.object({
  status: z.enum([...LOOP_STATUSES, 'ALL']).catch('OPEN'),
  kind: z.enum([...LOOP_KINDS, 'ALL']).catch('ALL')
});

export const createStandaloneLoopSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(200),
  kind: z.enum(LOOP_KINDS).default('QUESTION'),
  // the <select> sends '' for "No thread"
  threadId: z.union([z.literal('').transform(() => undefined), z.uuid()]).optional(),
  dueAt: z
    .string()
    .optional()
    .transform((v) => (v ? new Date(v) : undefined))
    .refine((d) => !d || !isNaN(d.getTime()), 'Invalid date')
});
