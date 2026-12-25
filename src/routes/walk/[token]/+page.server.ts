import { error, fail, redirect } from '@sveltejs/kit';
import { requireUser } from '#lib/server/guard.js';
import { comeAlong, invitation } from '#lib/server/repositories/walking.js';
import type { Actions, PageServerLoad } from './$types';

// An invitation to walk a road together
export const load: PageServerLoad = async ({ params, locals, setHeaders }) => {
	const road = await invitation(params.token);
	if (!road) error(404, 'This invitation doesn’t work any more');
	const { id, ownerId, walkers, ...shown } = road;
	if (locals.user?.id === ownerId) redirect(303, `/roadmap/${id}`);
	if (locals.user && walkers.includes(locals.user.id)) redirect(303, `/roadmap/walk/${id}`);
	setHeaders({
		'x-robots-tag': 'noindex, nofollow',
		'referrer-policy': 'same-origin',
		'cache-control': 'private, no-store'
	});
	return { ...shown, others: walkers.length - 1, token: params.token, signedIn: !!locals.user };
};

export const actions = {
	default: async ({ params, locals }) => {
		const user = requireUser(locals);
		const result = await comeAlong(user.id, params.token);
		if ('error' in result)
			return result.error === 'full'
				? fail(409, { walkError: 'This road is full already.' })
				: fail(404, { walkError: 'This invitation doesn’t work any more.' });
		redirect(303, `/roadmap/walk/${result.id}`);
	}
} satisfies Actions;
