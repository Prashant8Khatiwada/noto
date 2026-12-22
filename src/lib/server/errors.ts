import { randomBytes } from 'node:crypto';
import { db } from '#lib/server/db/client.js';

// Unexpected errors go in ErrorLog with a short reference the user can quote.

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789'; // no look-alikes
export function newRef() {
	return [...randomBytes(8)].map((b) => ALPHABET[b % ALPHABET.length]).join('');
}

export async function recordError(e: {
	ref?: string;
	source: 'server' | 'browser';
	message: string;
	stack?: string | null;
	route?: string | null;
	userId?: string | null;
}) {
	const ref = e.ref ?? newRef();
	try {
		await db.errorLog.create({
			data: {
				ref,
				source: e.source,
				message: e.message.slice(0, 2000),
				stack: e.stack?.slice(0, 8000) ?? null,
				route: e.route?.slice(0, 300) ?? null,
				userId: e.userId ?? null
			}
		});
	} catch {
		// never let error logging cause another error
	}
	return ref;
}

export function recentErrors(limit = 50) {
	return db.errorLog.findMany({ orderBy: { createdAt: 'desc' }, take: limit });
}
