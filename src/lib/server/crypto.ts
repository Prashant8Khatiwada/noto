import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { ENCRYPTION_KEY } from '$app/env/private';

// AES-256-GCM. Stored as "v1:<iv>:<tag>:<ciphertext>", each part base64.
const VERSION = 'v1';

function key(): Buffer {
	const raw = ENCRYPTION_KEY;
	if (!raw) throw new Error('ENCRYPTION_KEY is not set');
	const k = Buffer.from(raw, 'base64');
	if (k.length !== 32) throw new Error('ENCRYPTION_KEY must be 32 bytes, base64-encoded');
	return k;
}

/** True when a usable key is configured (AI settings are hidden otherwise). */
export function encryptionReady() {
	try {
		key();
		return true;
	} catch {
		return false;
	}
}

export function encrypt(plain: string): string {
	const iv = randomBytes(12);
	const cipher = createCipheriv('aes-256-gcm', key(), iv);
	const data = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
	const tag = cipher.getAuthTag();
	return [VERSION, iv, tag, data]
		.map((p) => (typeof p === 'string' ? p : p.toString('base64')))
		.join(':');
}

export function decrypt(stored: string): string {
	const [version, iv, tag, data] = stored.split(':');
	if (version !== VERSION || !iv || !tag || !data) throw new Error('Unreadable encrypted value');
	const decipher = createDecipheriv('aes-256-gcm', key(), Buffer.from(iv, 'base64'));
	decipher.setAuthTag(Buffer.from(tag, 'base64'));
	return Buffer.concat([decipher.update(Buffer.from(data, 'base64')), decipher.final()]).toString(
		'utf8'
	);
}
