import { dev } from '$app/env';
import { error } from '@sveltejs/kit';

// A page for checking that every control looks the same; only in development
export const load = () => {
	if (!dev) error(404, 'Not found');
};
