import { CATEGORIES } from '#lib/categories.js';
import { listedRoads } from '#lib/server/repositories/explore.js';
import { TOURS } from '#lib/tour.js';
import type { RequestHandler } from './$types';

// The front page, Explore, and every road whose author put it there
export const GET: RequestHandler = async ({ url }) => {
	const page = (path: string, changed?: Date) =>
		`<url><loc>${url.origin}${path}</loc>${changed ? `<lastmod>${changed.toISOString()}</lastmod>` : ''}</url>`;
	const pages = [
		page('/'),
		page('/tour'),
		page('/connect'),
		...TOURS.map((t) => page(`/tour/${t.id}`)),
		page('/explore'),
		...CATEGORIES.map((c) => page(`/explore?about=${c.id}`)),
		...(await listedRoads()).map((r) => page(`/r/${encodeURIComponent(r.slug ?? '')}`, r.updatedAt))
	];
	return new Response(
		`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.join('\n')}\n</urlset>\n`,
		{ headers: { 'content-type': 'application/xml', 'cache-control': 'public, max-age=3600' } }
	);
};
