import type { Handle, HandleServerError } from '@sveltejs/kit/hooks';
import { newRef, recordError } from '#lib/server/errors.js';
import {
	SESSION_COOKIE,
	validateSession,
	setSessionCookie,
	clearSessionCookie
} from '#lib/server/auth/session.js';

export const handle: Handle = async ({ event, resolve }) => {
	const token = event.cookies.get(SESSION_COOKIE) ?? null;
	event.locals.user = null;
	event.locals.sessionToken = null;

	if (token) {
		const session = await validateSession(token);
		if (session) {
			event.locals.user = session.user;
			event.locals.sessionToken = token;
			setSessionCookie(event.cookies, token, session.expiresAt);
		} else {
			clearSessionCookie(event.cookies);
		}
	}

	return resolve(event);
};

// Unexpected errors: logged with a short reference that the error page shows,
// so a report like "ref k3m9…" finds the stack trace. Expected errors (404 etc.)
// don't come here.
export const handleError: HandleServerError = async ({ kind, error, event }) => {
	if (kind !== 'unknown') return; // 404s, error(...) and validation keep their own message
	const ref = newRef();
	const e = error instanceof Error ? error : new Error(String(error));
	console.error(`[${ref}]`, e);
	await recordError({
		ref,
		source: 'server',
		message: e.message || 'Unknown error',
		stack: e.stack,
		route: event.route.id ?? event.url.pathname,
		userId: event.locals.user?.id
	});
	return { message: 'Something went wrong on our side.', ref };
};
