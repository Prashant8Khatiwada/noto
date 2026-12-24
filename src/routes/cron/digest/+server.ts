import { error, json } from '@sveltejs/kit';
import { cronAuthorised } from '#lib/server/cron-auth.js';
import { enqueue, runDueJobs } from '#lib/server/jobs.js';
import { emailReady } from '#lib/server/mailer.js';
import { dueReminders, markSent } from '#lib/server/repositories/reminders.js';
import { addDays } from '#lib/utils/day.js';
import type { RequestHandler } from './$types';

// POST /cron/digest with "Authorization: Bearer $CRON_SECRET", every 15 minutes
// or so. Queues a digest for everyone who's due (at most one a day) and the
// look back at the week on its day, then runs due jobs. Failed sends are retried by the job queue.
export const POST: RequestHandler = async ({ request }) => {
	if (!cronAuthorised(request.headers.get('authorization'))) error(401, 'Unauthorised');
	if (!emailReady()) return json({ queued: 0, error: 'Email is not set up' });
	let queued = 0;
	for (const due of await dueReminders()) {
		const { userId, timeZone, digest, week } = due;
		if (digest) await enqueue('digest', { userId, day: digest });
		// up to yesterday: a week is looked back at once it's over
		if (week) await enqueue('week', { userId, to: addDays(week, -1), timeZone });
		await markSent(userId, due);
		queued += (digest ? 1 : 0) + (week ? 1 : 0);
	}
	return json({ queued, jobs: await runDueJobs() });
};
