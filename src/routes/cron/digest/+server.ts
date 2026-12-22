import { error, json } from '@sveltejs/kit';
import { timingSafeEqual } from 'node:crypto';
import { CRON_SECRET } from '$app/env/private';
import { buildDigest, isEmpty, renderDigest } from '#lib/server/digest.js';
import { emailReady, sendEmail } from '#lib/server/mailer.js';
import { dueDigests, markDigestSent } from '#lib/server/repositories/reminders.js';
import type { RequestHandler } from './$types';

// POST /cron/digest with "Authorization: Bearer $CRON_SECRET". Call it every
// 15 minutes or so (any scheduler); each person gets at most one digest a day.
// Empty days send nothing.
function authorised(header: string | null) {
	if (!CRON_SECRET || !header?.startsWith('Bearer ')) return false;
	const a = Buffer.from(header.slice(7));
	const b = Buffer.from(CRON_SECRET);
	return a.length === b.length && timingSafeEqual(a, b);
}

export const POST: RequestHandler = async ({ request }) => {
	if (!authorised(request.headers.get('authorization'))) error(401, 'Unauthorised');
	if (!emailReady()) return json({ sent: 0, skipped: 0, error: 'Email is not set up' });
	let sent = 0;
	let skipped = 0;
	let failed = 0;
	for (const due of await dueDigests()) {
		const digest = await buildDigest(due.userId, due.today);
		if (!isEmpty(digest)) {
			const result = await sendEmail({
				to: due.user.email,
				...renderDigest(digest, due.user.name)
			});
			if (!result.ok) {
				failed++;
				continue; // try again at the next check
			}
			sent++;
		} else skipped++;
		await markDigestSent(due.userId, due.today);
	}
	return json({ sent, skipped, failed });
};
