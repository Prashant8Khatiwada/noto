import { ALLOWED_TYPES } from '#lib/server/repositories/attachments.js';

/** A stored file as a response: never sniffed, never run, sandboxed. */
export function fileResponse(
	file: { name: string; mime: string; data: Uint8Array },
	cache: string
) {
	if (!ALLOWED_TYPES[file.mime]) return null;
	const inline = file.mime.startsWith('image/') || file.mime === 'application/pdf';
	return new Response(new Uint8Array(file.data), {
		headers: {
			'content-type': file.mime,
			'content-disposition': `${inline ? 'inline' : 'attachment'}; filename="${file.name}"`,
			'x-content-type-options': 'nosniff',
			'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
			'cache-control': cache
		}
	});
}
