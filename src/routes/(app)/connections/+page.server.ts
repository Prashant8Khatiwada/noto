import { fail } from '@sveltejs/kit';
import { z } from 'zod';
import { endConnection, listConnections, mcpAddress } from '#lib/server/auth/oauth.js';
import { requireUser } from '#lib/server/guard.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => ({
	connections: await listConnections(requireUser(locals).id),
	address: mcpAddress(url)
});

export const actions = {
	end: async ({ request, locals }) => {
		const user = requireUser(locals);
		const id = z.uuid().safeParse((await request.formData()).get('id'));
		if (!id.success || !(await endConnection(user.id, id.data)))
			return fail(404, { message: 'It isn’t connected any more' });
	}
} satisfies Actions;
