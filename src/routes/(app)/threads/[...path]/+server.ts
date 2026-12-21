import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

// Old URL: /threads was renamed to /projects
export const GET: RequestHandler = ({ params, url }) => {
	const rest = params.path ? `/${params.path}` : '';
	redirect(308, `/projects${rest}${url.search}`);
};
