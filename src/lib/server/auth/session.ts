import { randomBytes, createHash } from 'node:crypto';
import type { Cookies } from '@sveltejs/kit';
import { db } from '#lib/server/db/client.js';

const DAY = 24 * 60 * 60 * 1000;
const SESSION_DAYS = 7;
export const SESSION_COOKIE = 'session';

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

export function generateToken() {
    return randomBytes(32).toString('base64url');
}

export async function createSession(token: string, userId: string) {
    return db.session.create({
        data: { id: hashToken(token), userId, expiresAt: new Date(Date.now() + SESSION_DAYS * DAY) }
    });
}

export async function validateSession(token: string) {
    const id = hashToken(token);
    const session = await db.session.findUnique({
        where: { id },
        include: { user: { select: { id: true, email: true, name: true } } }
    });
    if (!session) return null;

    if (session.expiresAt.getTime() < Date.now()) {
        await db.session.delete({ where: { id } });
        return null;
    }

    // Sliding expiry: extend if less than half the lifetime remains
    if (session.expiresAt.getTime() - Date.now() < (SESSION_DAYS / 2) * DAY) {
        session.expiresAt = new Date(Date.now() + SESSION_DAYS * DAY);
        await db.session.update({ where: { id }, data: { expiresAt: session.expiresAt } });
    }

    return session;
}

export async function invalidateSession(token: string) {
    await db.session.deleteMany({ where: { id: hashToken(token) } });
}

export function setSessionCookie(cookies: Cookies, token: string, expiresAt: Date) {
    cookies.set(SESSION_COOKIE, token, { path: '/', httpOnly: true, sameSite: 'lax', expires: expiresAt });
}

export function clearSessionCookie(cookies: Cookies) {
    cookies.delete(SESSION_COOKIE, { path: '/' });
}