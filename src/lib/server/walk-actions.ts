import { fail, type RequestEvent } from '@sveltejs/kit';
import { z } from 'zod';
import { requireUser } from '#lib/server/guard.js';
import { HOUR, hit } from '#lib/server/rate-limit.js';
import { wave } from '#lib/server/repositories/walking.js';

export const walkerSchema = z.object({ walker: z.uuid() });
export const idOf = (params: Partial<Record<string, string>>) =>
	z.uuid().safeParse(params.id).data ?? '00000000-0000-0000-0000-000000000000';

/** Waving works the same for the road's owner and for who walks along. */
export async function waveAction({ request, locals, params }: RequestEvent) {
	const user = requireUser(locals);
	const parsed = walkerSchema.safeParse(Object.fromEntries(await request.formData()));
	if (!parsed.success) return fail(400, { roadError: 'Invalid input' });
	if (!(await hit(`wave:${user.id}`, 60, HOUR)).ok)
		return fail(429, { roadError: 'That’s a lot of waving. Try again later.' });
	if (!(await wave(user.id, idOf(params), parsed.data.walker)))
		return fail(404, { roadError: 'They aren’t on this road any more.' });
}
