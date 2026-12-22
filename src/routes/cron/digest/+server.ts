import { error, json } from '@sveltejs/kit';
import { cronAuthorised } from '#lib/server/cron-auth.js';
import { enqueue, runDueJobs } from '#lib/server/jobs.js';
import { emailReady } from '#lib/server/mailer.js';
import { dueDigests, markDigestSent } from '#lib/server/repositories/reminders.js';
import type { RequestHandler } from './$types';

// POST /cron/digest with "Authorization: Bearer $CRON_SECRET", every 15 minutes
// or so. Queues one digest job per person who's due (at most one a day), then
// runs due jobs. Failed sends are retried by the job queue.
export const POST: RequestHandler = async ({ request }) => {
	if (!cronAuthorised(request.headers.get('authorization'))) error(401, 'Unauthorised');
	if (!emailReady()) return json({ queued: 0, error: 'Email is not set up' });
	let queued = 0;
	for (const due of await dueDigests()) {
		await enqueue('digest', { userId: due.userId, day: due.today });
		await markDigestSent(due.userId, due.today);
		queued++;
	}
	return json({ queued, jobs: await runDueJobs() });
};
