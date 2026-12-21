import { redirect } from '@sveltejs/kit';
import type { Actions } from './$types';
import { invalidateSession, clearSessionCookie } from '#lib/server/auth/session.js';

export const actions = {
  default: async ({ locals, cookies }) => {
    if (locals.sessionToken) await invalidateSession(locals.sessionToken);
    clearSessionCookie(cookies);
    redirect(303, '/login');
  }
} satisfies Actions;