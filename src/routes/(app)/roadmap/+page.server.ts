import { fail, redirect } from '@sveltejs/kit';
import { z } from 'zod';
import { requireUser } from '#lib/server/guard.js';
import { gatherLoose, projectOpenItems, roadItems, roads } from '#lib/server/repositories/items.js';
import { createThread } from '#lib/server/repositories/thread.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent, url }) => {
	const { user } = await parent();
	const { projects, loose } = await roads(user.id);
	const asked = url.searchParams.get('project');
	// 'none' = what's in no project; anything unknown falls back to the first road
	const shown =
		asked === 'none' && loose.length ? null : (projects.find((p) => p.id === asked) ?? projects[0]);
	const threadId = shown?.id ?? null;
	const isLoose = !shown && loose.length > 0;
	const [items, open] =
		shown || isLoose
			? await Promise.all([
					roadItems(user.id, threadId),
					shown ? projectOpenItems(user.id, shown.id) : []
				])
			: [[], []];
	return {
		roads: projects,
		loose,
		shown: shown ? { id: shown.id, title: shown.title, slug: shown.slug } : null,
		isLoose,
		items,
		questions: open.filter((i) => i.type === 'LOOP')
	};
};

const gatherSchema = z.object({
	target: z.union([z.literal('new'), z.uuid()]),
	title: z.string().trim().max(120).default(''),
	notes: z.string().optional()
});

export const actions = {
	// everything that is in no project, into one
	gather: async ({ request, locals }) => {
		const user = requireUser(locals);
		const parsed = gatherSchema.safeParse(Object.fromEntries(await request.formData()));
		if (!parsed.success) return fail(400, { gatherError: 'Pick a project' });
		const { target, title, notes } = parsed.data;
		if (target === 'new' && !title) return fail(400, { gatherError: 'Give the project a name' });
		const id =
			target === 'new' ? (await createThread(user.id, { title, kind: 'PROJECT' })).id : target;
		if (!(await gatherLoose(user.id, id, !!notes)))
			return fail(400, { gatherError: 'Nothing to move, or the project is gone' });
		redirect(303, `/roadmap?project=${id}`);
	}
} satisfies Actions;
