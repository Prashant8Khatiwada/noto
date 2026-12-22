import { error, json } from '@sveltejs/kit';
import { cronAuthorised } from '#lib/server/cron-auth.js';
import { pruneJobs, runDueJobs } from '#lib/server/jobs.js';
import type { RequestHandler } from './$types';

// POST /cron/jobs with "Authorization: Bearer $CRON_SECRET": runs due background jobs
export const POST: RequestHandler = async ({ request }) => {
	if (!cronAuthorised(request.headers.get('authorization'))) error(401, 'Unauthorised');
	const result = await runDueJobs(50);
	await pruneJobs();
	return json(result);
};
