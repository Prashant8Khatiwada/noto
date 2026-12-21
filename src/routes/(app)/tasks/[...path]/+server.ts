import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

// Old URL: /tasks went back to being /open-loops
export const GET: RequestHandler = () => {
	redirect(308, '/open-loops');
};
