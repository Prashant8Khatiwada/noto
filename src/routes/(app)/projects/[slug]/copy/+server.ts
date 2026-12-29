import { error } from '@sveltejs/kit';
import { projectMarkdown, written } from '#lib/copy.js';
import { requireUser } from '#lib/server/guard.js';
import { projectCopy } from '#lib/server/repositories/copy.js';
import type { RequestHandler } from './$types';

// GET /projects/<slug>/copy?as=json|md: the whole project, for "Copy" in its menu
export const GET: RequestHandler = async ({ params, locals, url }) => {
	const user = requireUser(locals);
	const as = url.searchParams.get('as') ?? 'md';
	if (as !== 'json' && as !== 'md') error(400, 'Unknown format');
	const project = await projectCopy(user.id, params.slug, url.origin);
	if (!project) error(404, 'Project not found');
	return new Response(written(as, project, projectMarkdown), {
		headers: {
			'content-type': as === 'json' ? 'application/json' : 'text/markdown; charset=utf-8',
			'cache-control': 'no-store',
			'x-content-type-options': 'nosniff'
		}
	});
};
