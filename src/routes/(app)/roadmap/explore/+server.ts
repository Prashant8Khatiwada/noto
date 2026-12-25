import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

// where Explore used to be
export const GET: RequestHandler = ({ url }) => redirect(308, `/discover${url.search}`);
