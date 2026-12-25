/** Where to go after logging in: only a place in this app, or null. */
export function safeNext(value: FormDataEntryValue | string | null | undefined): string | null {
	const inside = /^\/(?![/\\])/;
	if (typeof value !== 'string' || value.length > 2000 || !inside.test(value)) return null;
	try {
		const url = new URL(value, 'http://sketchroad.invalid');
		const path = url.pathname + url.search;
		return url.origin === 'http://sketchroad.invalid' && inside.test(path) ? path : null;
	} catch {
		return null;
	}
}
