import { db } from '#lib/server/db/client.js';

// Files pasted or dropped into the writing box. Only types that are safe to
// show in a page; SVG and HTML are refused because they can carry scripts.
export const ALLOWED_TYPES: Record<string, string> = {
	'image/png': 'png',
	'image/jpeg': 'jpg',
	'image/gif': 'gif',
	'image/webp': 'webp',
	'application/pdf': 'pdf',
	'text/plain': 'txt'
};
export const MAX_FILE_BYTES = 5_000_000;
export const MAX_TOTAL_BYTES = 200_000_000;

export type SaveResult =
	{ ok: true; id: string; name: string; mime: string } | { ok: false; error: string };

export async function saveAttachment(userId: string, file: File): Promise<SaveResult> {
	if (!ALLOWED_TYPES[file.type])
		return { ok: false, error: 'Only images (PNG, JPG, GIF, WebP), PDF and text files.' };
	if (file.size > MAX_FILE_BYTES) return { ok: false, error: 'Files can be up to 5 MB.' };
	const used = await db.attachment.aggregate({ where: { userId }, _sum: { size: true } });
	if ((used._sum.size ?? 0) + file.size > MAX_TOTAL_BYTES)
		return { ok: false, error: 'Your file space is full (200 MB).' };
	const name = file.name.replace(/[^\w .()-]/g, '_').slice(0, 120) || 'file';
	const created = await db.attachment.create({
		data: {
			userId,
			name,
			mime: file.type,
			size: file.size,
			data: new Uint8Array(await file.arrayBuffer())
		},
		select: { id: true }
	});
	return { ok: true, id: created.id, name, mime: file.type };
}

export function getAttachment(userId: string, id: string) {
	return db.attachment.findFirst({
		where: { id, userId },
		select: { name: true, mime: true, data: true }
	});
}
