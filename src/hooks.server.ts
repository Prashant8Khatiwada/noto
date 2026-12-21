import type { Handle } from '@sveltejs/kit/hooks';
import {
    SESSION_COOKIE, validateSession, setSessionCookie, clearSessionCookie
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