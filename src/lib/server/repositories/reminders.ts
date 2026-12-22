import { db } from '#lib/server/db/client.js';
import { digestDue } from '#lib/reminders.js';
import { dayToDate, type Day } from '#lib/utils/day.js';

export const DEFAULT_REMINDERS = { emailDigest: false, digestHour: 8, timeZone: 'UTC' };

export async function reminderSettings(userId: string) {
	const row = await db.reminderSetting.findUnique({
		where: { userId },
		select: { emailDigest: true, digestHour: true, timeZone: true }
	});
	return row ?? DEFAULT_REMINDERS;
}

export function saveReminderSettings(
	userId: string,
	data: { emailDigest: boolean; digestHour: number; timeZone: string }
) {
	return db.reminderSetting.upsert({
		where: { userId },
		create: { userId, ...data },
		update: data
	});
}

/** People whose digest is due now (see digestDue). */
export async function dueDigests(now = new Date()) {
	const rows = await db.reminderSetting.findMany({
		where: { emailDigest: true },
		select: {
			userId: true,
			digestHour: true,
			timeZone: true,
			lastDigestOn: true,
			user: { select: { email: true, name: true } }
		},
		take: 5000
	});
	return rows.flatMap((r) => {
		const today = digestDue(r, now);
		return today ? [{ ...r, today }] : [];
	});
}

export function markDigestSent(userId: string, day: Day) {
	return db.reminderSetting.update({ where: { userId }, data: { lastDigestOn: dayToDate(day) } });
}
