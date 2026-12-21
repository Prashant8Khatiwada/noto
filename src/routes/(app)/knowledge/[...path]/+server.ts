import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

// Old URL: /knowledge was renamed to /notes
export const GET: RequestHandler = ({ params, url }) => {
	const rest = params.path ? `/${params.path}` : '';
	redirect(308, `/notes${rest}${url.search}`);
};
