import { fail, redirect } from '@sveltejs/kit';
import { SCOPES } from '#lib/connections.js';
import { grantCode, readAsked, wayBack } from '#lib/server/auth/oauth.js';
import { HOUR, hit, waitMessage } from '#lib/server/rate-limit.js';
import type { Actions, PageServerLoad } from './$types';

/** Only to addresses readAsked let through: see appAt in connections.ts. */
const out = { external: true };

export const load: PageServerLoad = async ({ locals, url, setHeaders }) => {
	setHeaders({ 'cache-control': 'no-store', 'referrer-policy': 'same-origin' });
	const read = await readAsked(url);
	if ('back' in read) redirect(303, read.back, out);
	if ('problem' in read) return { problem: read.problem };
	if (!locals.user) redirect(303, `/login?next=${encodeURIComponent(url.pathname + url.search)}`);
	const { app, name, redirectUri, scopes } = read.asked;
	return {
		app,
		name,
		host: new URL(redirectUri).host,
		may: scopes.map((s) => SCOPES[s]),
		email: locals.user.email
	};
};

export const actions = {
	default: async ({ request, locals, url }) => {
		const answer = (await request.formData()).get('answer');
		// what's asked for is read again from the address: nothing in the form is trusted
		const read = await readAsked(url);
		if ('back' in read) redirect(303, read.back, out);
		if ('problem' in read) return fail(400, { message: read.problem });
		if (!locals.user) redirect(303, `/login?next=${encodeURIComponent(url.pathname + url.search)}`);
		if (answer !== 'yes') redirect(303, wayBack(url, read.asked, { error: 'access_denied' }), out);
		const limit = await hit(`oauth:yes:${locals.user.id}`, 30, HOUR);
		if (!limit.ok)
			return fail(429, { message: `Too many tries. ${waitMessage(limit.retryAfter)}` });
		const code = await grantCode(locals.user.id, read.asked);
		redirect(303, wayBack(url, read.asked, { code }), out);
	}
} satisfies Actions;
