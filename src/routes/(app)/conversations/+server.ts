import { redirect } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** The page was called Conversations before; old links and bookmarks still work. */
export const GET: RequestHandler = ({ url }) => redirect(308, `/import${url.search}`);
