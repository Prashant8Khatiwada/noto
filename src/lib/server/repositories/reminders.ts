import { db } from '#lib/server/db/client.js';
import { digestDue, weekDue } from '#lib/reminders.js';
import { dayToDate, type Day } from '#lib/utils/day.js';

export const DEFAULT_REMINDERS = {
	emailDigest: false,
	digestHour: 8,
	timeZone: 'UTC',
	weekEmail: false,
	weekDay: 0
};

export async function reminderSettings(userId: string) {
	const row = await db.reminderSetting.findUnique({
		where: { userId },
		select: {
			emailDigest: true,
			digestHour: true,
			timeZone: true,
			weekEmail: true,
			weekDay: true
		}
	});
	return row ?? DEFAULT_REMINDERS;
}

export function saveReminderSettings(userId: string, data: typeof DEFAULT_REMINDERS) {
	return db.reminderSetting.upsert({
		where: { userId },
		create: { userId, ...data },
		update: data
	});
}

/** Whose digest or look back at the week is due now (see digestDue and weekDue). */
export async function dueReminders(now = new Date()) {
	const rows = await db.reminderSetting.findMany({
		where: { OR: [{ emailDigest: true }, { weekEmail: true }] },
		take: 5000
	});
	return rows.flatMap((r) => {
		const digest = r.emailDigest ? digestDue(r, now) : null;
		const week = r.weekEmail ? weekDue(r, now) : null;
		return digest || week ? [{ userId: r.userId, timeZone: r.timeZone, digest, week }] : [];
	});
}

export function markSent(userId: string, sent: { digest: Day | null; week: Day | null }) {
	return db.reminderSetting.update({
		where: { userId },
		data: {
			...(sent.digest && { lastDigestOn: dayToDate(sent.digest) }),
			...(sent.week && { lastWeekOn: dayToDate(sent.week) })
		}
	});
}
