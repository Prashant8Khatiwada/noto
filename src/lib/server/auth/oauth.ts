import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { dev } from '$app/env';
import { APP_URL } from '$app/env/private';
import { appAt, readScopes, sameRedirect, type Scope } from '#lib/connections.js';
import { db } from '#lib/server/db/client.js';
import type { Prisma } from '#lib/server/generated/prisma/client.js';
import { DAY, HOUR, MINUTE } from '#lib/server/rate-limit.js';

// Signing in to Sketchroad from ChatGPT, Claude or another assistant: OAuth 2.1 for public
// clients (a code with PKCE, no client secrets), as MCP asks for. The app registers itself,
// sends the person to /oauth/authorize, and swaps the code it gets back for tokens.
// Codes and tokens are only kept as hashes.

const CODE_LASTS = 5 * MINUTE;
export const ACCESS_LASTS = HOUR;
const REFRESH_LASTS = 60 * DAY;
/** An answer can get lost on the way: the same refresh token may be sent again this soon. */
const AGAIN_WITHIN = MINUTE;

type Tx = Prisma.TransactionClient;
const hash = (secret: string) => createHash('sha256').update(secret).digest('hex');
const secret = (prefix: string) => `${prefix}_${randomBytes(32).toString('base64url')}`;
const from = (ms: number) => new Date(Date.now() + ms);
const isId = (v: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);

/** The public address. Behind a proxy the request itself may say http or another host. */
export const siteOrigin = (url: URL) => (dev || !APP_URL ? url.origin : new URL(APP_URL).origin);
export const mcpAddress = (url: URL) => `${siteOrigin(url)}/mcp`;

export async function registerClient(name: string, redirectUris: string[]) {
	if (Math.random() < 0.02) void sweep();
	return db.oAuthClient.create({ data: { name, redirectUris } });
}

// ------------------------------------------------------------------ asking

export type Asked = {
	clientId: string;
	/** where it goes back to, in words: "Claude" */
	app: string;
	/** what it calls itself */
	name: string;
	redirectUri: string;
	scopes: Scope[];
	challenge: string;
	resource: string;
	state: string | null;
};

/** The way back to the app, with a code or an error. */
export function wayBack(url: URL, asked: Pick<Asked, 'redirectUri' | 'state'>, answer: object) {
	const to = new URL(asked.redirectUri);
	for (const [k, v] of Object.entries(answer)) to.searchParams.set(k, String(v));
	if (asked.state !== null) to.searchParams.set('state', asked.state);
	to.searchParams.set('iss', siteOrigin(url));
	return to.href;
}

/**
 * Reads what an app asks for in the address of /oauth/authorize. `problem`: it can't be
 * trusted with an answer, so only the person is told. `back`: the app is told.
 */
export async function readAsked(
	url: URL
): Promise<{ asked: Asked } | { problem: string } | { back: string }> {
	const p = url.searchParams;
	const clientId = p.get('client_id') ?? '';
	const client = isId(clientId) && (await db.oAuthClient.findUnique({ where: { id: clientId } }));
	if (!client) return { problem: 'Sketchroad doesn’t know the app that sent you here.' };
	const redirectUri = p.get('redirect_uri') ?? '';
	const app = appAt(redirectUri);
	if (!app || !client.redirectUris.some((r) => sameRedirect(r, redirectUri)))
		return { problem: 'The app wants its answer sent somewhere it didn’t say before.' };

	const to = { redirectUri, state: p.get('state') };
	const back = (error: string, error_description: string) => ({
		back: wayBack(url, to, { error, error_description })
	});
	if (p.get('response_type') !== 'code')
		return back('unsupported_response_type', 'Only response_type=code');
	const challenge = p.get('code_challenge') ?? '';
	if (p.get('code_challenge_method') !== 'S256' || !/^[\w-]{43}$/.test(challenge))
		return back('invalid_request', 'PKCE with S256 is required');
	const resource = readResource(url, p.get('resource'));
	if (!resource) return back('invalid_target', `The resource is ${mcpAddress(url)}`);
	return {
		asked: {
			clientId,
			app,
			name: client.name,
			...to,
			scopes: readScopes(p.get('scope')),
			challenge,
			resource
		}
	};
}

/** Tokens are for /mcp here and nothing else. Left out, that's what is meant. */
export function readResource(url: URL, asked: string | null) {
	const own = mcpAddress(url);
	return !asked || asked.replace(/\/$/, '') === own ? own : null;
}

/** The person said yes: a code, good once and for five minutes. */
export async function grantCode(userId: string, asked: Asked) {
	const code = secret('code');
	await db.oAuthCode.create({
		data: {
			hash: hash(code),
			connectionId: randomUUID(),
			userId,
			clientId: asked.clientId,
			app: asked.app,
			scopes: asked.scopes,
			redirectUri: asked.redirectUri,
			challenge: asked.challenge,
			resource: asked.resource,
			expiresAt: from(CODE_LASTS)
		}
	});
	return code;
}

// ------------------------------------------------------------------ tokens

async function newTokens(tx: Tx, connectionId: string, scopes: string[]) {
	const access = secret('sketchroad_at');
	const refresh = secret('sketchroad_rt');
	await tx.connectionToken.createMany({
		data: [
			{ hash: hash(access), connectionId, refresh: false, expiresAt: from(ACCESS_LASTS) },
			{ hash: hash(refresh), connectionId, refresh: true, expiresAt: from(REFRESH_LASTS) }
		]
	});
	return {
		access_token: access,
		token_type: 'Bearer',
		expires_in: ACCESS_LASTS / 1000,
		refresh_token: refresh,
		scope: scopes.join(' ')
	};
}
export type Tokens = Awaited<ReturnType<typeof newTokens>>;

/** Swaps a code for tokens. Null if anything about it is wrong. */
export async function useCode(q: {
	code: string;
	clientId: string;
	redirectUri: string;
	verifier: string;
}): Promise<Tokens | null> {
	const row = await db.oAuthCode.findUnique({ where: { hash: hash(q.code) } });
	if (!row || row.clientId !== q.clientId) return null;
	if (row.usedAt) {
		// a code that comes twice may have been stolen: what came of it ends too
		await db.connection.deleteMany({ where: { id: row.connectionId } });
		return null;
	}
	const challenge = createHash('sha256').update(q.verifier).digest('base64url');
	if (row.redirectUri !== q.redirectUri || row.challenge !== challenge) return null;
	return db.$transaction(async (tx) => {
		const { count } = await tx.oAuthCode.updateMany({
			where: { hash: row.hash, usedAt: null, expiresAt: { gt: new Date() } },
			data: { usedAt: new Date() }
		});
		if (!count) return null;
		const { connectionId: id, userId, clientId, app, scopes, resource } = row;
		await tx.connection.create({ data: { id, userId, clientId, app, scopes, resource } });
		return newTokens(tx, id, scopes);
	});
}

/** New tokens for an old refresh token, which is used up by it. */
export async function useRefresh(token: string, clientId: string): Promise<Tokens | null> {
	const row = await db.connectionToken.findUnique({
		where: { hash: hash(token) },
		include: { connection: { select: { id: true, clientId: true, scopes: true } } }
	});
	if (!row?.refresh || row.connection.clientId !== clientId || row.expiresAt < new Date())
		return null;
	const { id, scopes } = row.connection;
	if (row.usedAt && Date.now() - row.usedAt.getTime() > AGAIN_WITHIN) {
		await db.connection.deleteMany({ where: { id } });
		return null;
	}
	return db.$transaction(async (tx) => {
		await tx.connectionToken.updateMany({
			where: { hash: row.hash, usedAt: null },
			data: { usedAt: new Date() }
		});
		const old = { lt: new Date(Date.now() - 7 * DAY) };
		await tx.connectionToken.deleteMany({
			where: {
				connectionId: id,
				OR: [{ refresh: true, usedAt: old }, { expiresAt: { lt: new Date() } }]
			}
		});
		return newTokens(tx, id, scopes);
	});
}

/** The app signs itself out. Whichever of its tokens it sends, the connection ends. */
export async function endByToken(token: string, clientId: string) {
	await db.connection.deleteMany({
		where: { clientId, tokens: { some: { hash: hash(token) } } }
	});
}

/** Whose access token this is, and what it may do. Null if it's no good (any more). */
export async function connectionOf(token: string, resource: string) {
	const row = await db.connectionToken.findUnique({
		where: { hash: hash(token) },
		include: { connection: true }
	});
	if (!row || row.refresh || row.expiresAt < new Date() || row.connection.resource !== resource)
		return null;
	const { id, userId, scopes, lastUsedAt } = row.connection;
	if (!lastUsedAt || Date.now() - lastUsedAt.getTime() > 5 * MINUTE)
		await db.connection.updateMany({ where: { id }, data: { lastUsedAt: new Date() } });
	return { id, userId, scopes: scopes as Scope[] };
}

// ------------------------------------------------------------------ the person's list

const alive = () => ({ tokens: { some: { refresh: true, expiresAt: { gt: new Date() } } } });

export function listConnections(userId: string) {
	return db.connection.findMany({
		where: { userId, ...alive() },
		orderBy: { createdAt: 'desc' },
		select: {
			id: true,
			app: true,
			scopes: true,
			createdAt: true,
			lastUsedAt: true,
			client: { select: { name: true } }
		}
	});
}

export async function endConnection(userId: string, id: string) {
	return (await db.connection.deleteMany({ where: { id, userId } })).count > 0;
}

/** Now and then: what has run out, and apps that registered and never came back. */
async function sweep() {
	try {
		const now = new Date();
		await db.oAuthCode.deleteMany({ where: { expiresAt: { lt: from(-DAY) } } });
		await db.connection.deleteMany({
			where: { createdAt: { lt: from(-DAY) }, NOT: alive() }
		});
		await db.connectionToken.deleteMany({ where: { expiresAt: { lt: now } } });
		await db.oAuthClient.deleteMany({
			where: { createdAt: { lt: from(-180 * DAY) }, connections: { none: {} } }
		});
	} catch {
		// next time
	}
}
