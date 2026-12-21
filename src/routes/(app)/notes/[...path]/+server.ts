import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

// Old URL: /notes is now /knowledge
export const GET: RequestHandler = ({ url }) => {
	redirect(308, `/knowledge${url.search}`);
};
