import { error } from '@sveltejs/kit';
import { requireUser } from '#lib/server/guard.js';
import { exportData, toMarkdown } from '#lib/server/repositories/export.js';
import type { RequestHandler } from './$types';

// GET /settings/export?format=json|md: download everything you've written
export const GET: RequestHandler = async ({ locals, url }) => {
	const user = requireUser(locals);
	const format = url.searchParams.get('format') ?? 'json';
	if (format !== 'json' && format !== 'md') error(400, 'Unknown format');
	const data = await exportData(user.id);
	const stamp = data.exportedAt.slice(0, 10);
	const body = format === 'json' ? JSON.stringify(data, null, 2) : toMarkdown(data);
	return new Response(body, {
		headers: {
			'content-type': format === 'json' ? 'application/json' : 'text/markdown; charset=utf-8',
			'content-disposition': `attachment; filename="sketchroad-${stamp}.${format}"`,
			'cache-control': 'no-store'
		}
	});
};
