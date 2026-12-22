import { db } from '#lib/server/db/client.js';
import { decrypt, encrypt } from '#lib/server/crypto.js';
import type { AiProvider } from '#lib/server/generated/prisma/client.js';
import type { AiConfig } from '#lib/server/ai/client.js';

/** What the UI may see: never the key itself, only its last 4 characters. */
export function aiStatus(userId: string) {
	return db.aiSetting.findUnique({
		where: { userId },
		select: { provider: true, model: true, keyLast4: true, updatedAt: true }
	});
}

/** The decrypted config, for server-side AI calls only. */
export async function aiConfig(userId: string): Promise<AiConfig | null> {
	const s = await db.aiSetting.findUnique({ where: { userId } });
	if (!s) return null;
	try {
		return { provider: s.provider, model: s.model, key: decrypt(s.keyCipher) };
	} catch {
		// ENCRYPTION_KEY changed: the stored key can't be read any more
		return null;
	}
}

/** Saves provider and model; a new key replaces the old one, no key keeps it. */
export async function saveAiSetting(
	userId: string,
	data: { provider: AiProvider; model: string; key?: string }
) {
	const existing = await db.aiSetting.findUnique({ where: { userId }, select: { provider: true } });
	if (!data.key) {
		// switching provider needs that provider's key
		if (!existing || existing.provider !== data.provider) return false;
		await db.aiSetting.update({ where: { userId }, data: { model: data.model } });
		return true;
	}
	const fields = {
		provider: data.provider,
		model: data.model,
		keyCipher: encrypt(data.key),
		keyLast4: data.key.slice(-4)
	};
	await db.aiSetting.upsert({ where: { userId }, create: { userId, ...fields }, update: fields });
	return true;
}

export async function removeAiSetting(userId: string) {
	await db.aiSetting.deleteMany({ where: { userId } });
}
