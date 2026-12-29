import { json } from '@sveltejs/kit';
import { z } from 'zod';
import { parseCapture } from '#lib/capture/parse.js';
import { apiUser, body, fail } from '#lib/server/api.js';
import { apiItems } from '#lib/server/repositories/api.js';
import { captureItems } from '#lib/server/repositories/items.js';
import { todayIn } from '#lib/utils/day.js';
import { db } from '#lib/server/db/client.js';
import type { RequestHandler } from './$types';

const TYPES = { note: 'NOTE', todo: 'TODO', question: 'LOOP' } as const;
const STATUSES = { open: 'OPEN', done: 'DONE', dropped: 'DROPPED' } as const;

const listQuery = z.object({
	type: z.enum(['note', 'todo', 'question']).optional(),
	status: z.enum(['open', 'done', 'dropped']).optional(),
	project: z.string().max(120).optional(),
	tag: z.string().max(40).optional(),
	// `next` of the page before; a plain time works as well
	before: z
		.string()
		.transform((v) => v.split('_'))
		.pipe(z.union([z.tuple([z.iso.datetime()]), z.tuple([z.iso.datetime(), z.uuid()])]))
		.optional(),
	limit: z.coerce.number().int().min(1).max(100).default(50)
});

/** GET /api/v1/items: newest first, filtered; ?before= the `next` cursor for more. */
export const GET: RequestHandler = async (event) => {
	const userId = await apiUser(event);
	if (userId instanceof Response) return userId;
	const q = listQuery.safeParse(Object.fromEntries(event.url.searchParams));
	if (!q.success) return fail(400, q.error.issues[0].message);
	const { type, status, before, tag, ...rest } = q.data;
	return json(
		await apiItems(userId, {
			...rest,
			type: type && TYPES[type],
			status: status && STATUSES[status],
			tag: tag?.toLowerCase(),
			before: before && { at: new Date(before[0]), id: before[1] }
		})
	);
};

const validZone = (tz: string) => {
	try {
		new Intl.DateTimeFormat('en', { timeZone: tz });
		return true;
	} catch {
		return false;
	}
};

const createBody = z.object({
	text: z.string().trim().min(1, 'Send some text').max(20_000),
	project: z.string().max(120).optional(),
	day: z.iso.date().optional(),
	timeZone: z.string().max(64).refine(validZone, 'Unknown time zone').optional()
});

/** POST /api/v1/items { text, project?, day?, timeZone? }: the same syntax as the writing box. */
export const POST: RequestHandler = async (event) => {
	const userId = await apiUser(event);
	if (userId instanceof Response) return userId;
	const b = createBody.safeParse(await body(event.request));
	if (!b.success) return fail(400, b.error.issues[0].message);
	const { text, project, day, timeZone } = b.data;
	let threadId: string | undefined;
	if (project) {
		const t = await db.thread.findFirst({
			where: { userId, slug: project, roadOnly: false },
			select: { id: true }
		});
		if (!t) return fail(404, `No project called ${project}`);
		threadId = t.id;
	}
	const today = todayIn(timeZone ?? 'UTC');
	const result = await captureItems(
		userId,
		parseCapture(text, today),
		today,
		threadId,
		day ?? today
	);
	if (!result.ok) return fail(400, result.error);
	return json({ created: result.ids }, { status: 201 });
};
