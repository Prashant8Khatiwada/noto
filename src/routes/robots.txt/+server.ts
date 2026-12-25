import type { RequestHandler } from './$types';

// Pages with a secret in their address say "noindex" themselves, which only works if they
// can be read: so they aren't listed here
export const GET: RequestHandler = ({ url }) =>
	new Response(
		`User-agent: *\nDisallow: /api/\nDisallow: /cron/\n\nSitemap: ${url.origin}/sitemap.xml\n`,
		{
			headers: {
				'content-type': 'text/plain; charset=utf-8',
				'cache-control': 'public, max-age=3600'
			}
		}
	);
