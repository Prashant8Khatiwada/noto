import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

// Old URL: /open-loops was renamed to /tasks
export const GET: RequestHandler = ({ params, url }) => {
	const rest = params.path ? `/${params.path}` : '';
	redirect(308, `/tasks${rest}${url.search}`);
};
