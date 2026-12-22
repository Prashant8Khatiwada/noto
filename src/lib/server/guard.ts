import { redirect } from '@sveltejs/kit';

/** The signed-in user, or a redirect to /login. */
export function requireUser(locals: App.Locals) {
	if (!locals.user) redirect(303, '/login');
	return locals.user;
}
