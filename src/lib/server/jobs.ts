import { db } from '#lib/server/db/client.js';
import { buildDigest, isEmpty, renderDigest } from '#lib/server/digest.js';
import { sendEmail } from '#lib/server/mailer.js';
import { sendReset } from '#lib/server/auth/reset.js';
import { inviteEmail, weekEmail } from '#lib/server/emails.js';
import { isQuiet, lookBack } from '#lib/server/repositories/look-back.js';
import { deliver, type WebhookJob } from '#lib/server/webhook-delivery.js';

// A small job queue in Postgres. enqueue() adds work; runDueJobs() claims due
// jobs with FOR UPDATE SKIP LOCKED (safe with several runners), runs them, and
// retries failures with backoff until maxAttempts.

type Handlers = {
	digest: { userId: string; day: string };
	week: { userId: string; to: string; timeZone: string };
	'reset-email': { email: string };
	'invite-email': { to: string; inviter: string; project: string };
	webhook: WebhookJob;
};
export type JobType = keyof Handlers;

const handlers: { [K in JobType]: (p: Handlers[K]) => Promise<void> } = {
	async digest({ userId, day }) {
		const user = await db.user.findUnique({
			where: { id: userId },
			select: { email: true, name: true }
		});
		if (!user) return; // account deleted since: nothing to do
		const digest = await buildDigest(userId, day);
		if (isEmpty(digest)) return;
		const sent = await sendEmail({ to: user.email, ...renderDigest(digest, user.name) });
		if (!sent.ok) throw new Error(sent.error);
	},
	async week({ userId, to, timeZone }) {
		const user = await db.user.findUnique({
			where: { id: userId },
			select: { email: true, name: true }
		});
		if (!user) return;
		const week = await lookBack(userId, to, timeZone);
		if (isQuiet(week)) return;
		const sent = await sendEmail({ to: user.email, ...weekEmail(week, user.name) });
		if (!sent.ok) throw new Error(sent.error);
	},
	'reset-email': ({ email }) => sendReset(email),
	async 'invite-email'(p) {
		const sent = await sendEmail({ to: p.to, ...inviteEmail(p.inviter, p.project) });
		if (!sent.ok) throw new Error(sent.error);
	},
	webhook: deliver
};

export function enqueue<K extends JobType>(type: K, payload: Handlers[K], runAt = new Date()) {
	return db.job.create({
		data: { type, payload, runAt },
		select: { id: true }
	});
}

type Claimed = {
	id: string;
	type: string;
	payload: unknown;
	attempts: number;
	maxAttempts: number;
};

/** Runs up to `limit` due jobs. Returns how many finished, will retry, or failed for good. */
export async function runDueJobs(limit = 25) {
	const now = new Date();
	const lockUntil = new Date(now.getTime() + 5 * 60_000);
	// due and queued, or "running" but its runner died (lock expired)
	const jobs = await db.$queryRaw<Claimed[]>`
		UPDATE "Job" SET status = 'RUNNING', attempts = attempts + 1,
			"lockedUntil" = ${lockUntil}::timestamp, "updatedAt" = ${now}::timestamp
		WHERE id IN (
			SELECT id FROM "Job"
			WHERE (status = 'QUEUED' AND "runAt" <= ${now}::timestamp)
				OR (status = 'RUNNING' AND "lockedUntil" < ${now}::timestamp)
			ORDER BY "runAt" LIMIT ${limit}
			FOR UPDATE SKIP LOCKED
		)
		RETURNING id, type, payload, attempts, "maxAttempts"`;

	const result = { done: 0, retry: 0, failed: 0 };
	for (const job of jobs) {
		try {
			const run = handlers[job.type as JobType] as ((p: unknown) => Promise<void>) | undefined;
			if (!run) throw new Error(`No handler for job type "${job.type}"`);
			await run(job.payload);
			await db.job.update({
				where: { id: job.id },
				data: { status: 'DONE', lockedUntil: null, lastError: null }
			});
			result.done++;
		} catch (e) {
			const message = e instanceof Error ? e.message : String(e);
			const giveUp = job.attempts >= job.maxAttempts;
			await db.job.update({
				where: { id: job.id },
				data: {
					status: giveUp ? 'FAILED' : 'QUEUED',
					lockedUntil: null,
					lastError: message.slice(0, 1000),
					// 2, 4, 8, 16… minutes
					runAt: new Date(Date.now() + 2 ** job.attempts * 60_000)
				}
			});
			result[giveUp ? 'failed' : 'retry']++;
		}
	}
	return result;
}

/** Finished jobs older than two weeks are cleared. */
export function pruneJobs() {
	return db.job.deleteMany({
		where: { status: 'DONE', updatedAt: { lt: new Date(Date.now() - 14 * 864e5) } }
	});
}
