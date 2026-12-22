import { timingSafeEqual } from 'node:crypto';
import { CRON_SECRET } from '$app/env/private';

/** "Authorization: Bearer $CRON_SECRET", compared in constant time. Off without a secret. */
export function cronAuthorised(header: string | null) {
	if (!CRON_SECRET || !header?.startsWith('Bearer ')) return false;
	const a = Buffer.from(header.slice(7));
	const b = Buffer.from(CRON_SECRET);
	return a.length === b.length && timingSafeEqual(a, b);
}
