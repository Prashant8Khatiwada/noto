import { json } from '@sveltejs/kit';

// How the endpoints an app calls by itself answer (RFC 6749): never kept by a cache.

const headers = { 'cache-control': 'no-store', pragma: 'no-cache' };
export const reply = (data: object, status = 200) => json(data, { status, headers });
export const refuse = (error: string, error_description: string, status = 400) =>
	reply({ error, error_description }, status);

/** The fields of a form, or null if it isn't one. A field sent twice counts as wrong. */
export async function fields(request: Request) {
	const type = request.headers.get('content-type') ?? '';
	if (!/^application\/x-www-form-urlencoded\b/i.test(type)) return null;
	const p = new URLSearchParams(await request.text());
	const keys = [...p.keys()];
	return new Set(keys).size === keys.length ? (name: string) => p.get(name) ?? '' : null;
}
