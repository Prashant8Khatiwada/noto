import type { Cookies } from '@sveltejs/kit';
import { todayIn } from '#lib/utils/day.js';

/** The browser sets a `tz` cookie (see routes/+layout.svelte); UTC until it has. */
export const userTimeZone = (cookies: Cookies) => cookies.get('tz') || 'UTC';
export const userToday = (cookies: Cookies) => todayIn(userTimeZone(cookies));
