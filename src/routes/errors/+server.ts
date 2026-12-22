import { z } from 'zod';
import { recordError } from '#lib/server/errors.js';
import { hit, MINUTE, perIp } from '#lib/server/rate-limit.js';
import type { RequestHandler } from './$types';

const reportSchema = z.object({
	ref: z.string().regex(/^[a-z0-9]{4,16}$/),
	message: z.string().max(2000),
	stack: z.string().max(8000).optional(),
	route: z.string().max(300).optional()
});

// POST /errors: crash reports from the browser (see hooks.client.ts)
export const POST: RequestHandler = async ({ request, locals, getClientAddress }) => {
	if (!(await hit(`errors:${getClientAddress()}`, perIp(20), 10 * MINUTE)).ok)
		return new Response(null, { status: 429 });
	const parsed = reportSchema.safeParse(await request.json().catch(() => null));
	if (!parsed.success) return new Response(null, { status: 400 });
	await recordError({ ...parsed.data, source: 'browser', userId: locals.user?.id });
	return new Response(null, { status: 204 });
};
