import { createHash, randomBytes } from 'node:crypto';
import { db } from '#lib/server/db/client.js';

// Personal access tokens. The token is shown once; only its SHA-256 is kept.

const hash = (token: string) => createHash('sha256').update(token).digest('hex');
export const MAX_TOKENS = 10;

export function listTokens(userId: string) {
	return db.apiToken.findMany({
		where: { userId },
		orderBy: { createdAt: 'desc' },
		select: { id: true, name: true, last4: true, lastUsedAt: true, createdAt: true }
	});
}

/** Makes a token and returns it in full: the only time it can be seen. */
export async function createToken(userId: string, name: string) {
	if ((await db.apiToken.count({ where: { userId } })) >= MAX_TOKENS) return null;
	const token = `sketchroad_${randomBytes(32).toString('base64url')}`;
	await db.apiToken.create({
		data: { userId, name, tokenHash: hash(token), last4: token.slice(-4) }
	});
	return token;
}

export async function revokeToken(userId: string, id: string) {
	const { count } = await db.apiToken.deleteMany({ where: { id, userId } });
	return count > 0;
}

/** The token's owner, or null. Notes when it was last used (at most every 5 minutes). */
export async function tokenOwner(token: string) {
	if (!/^(sketchroad|noto)_[\w-]{43}$/.test(token)) return null;
	const row = await db.apiToken.findUnique({
		where: { tokenHash: hash(token) },
		select: { id: true, userId: true, lastUsedAt: true }
	});
	if (!row) return null;
	if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 5 * 60_000)
		await db.apiToken.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } });
	return { tokenId: row.id, userId: row.userId };
}
