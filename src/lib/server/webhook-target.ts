import { lookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { dev } from '$app/env';
import { isPrivateAddress } from '#lib/server/ip.js';

// Where a webhook may point: a public https address. Private, loopback,
// link-local and metadata addresses are refused, so a webhook can't be used
// to reach inside the server's network. (Local addresses are allowed in dev.)

/** Checks the URL's form only (for the form, without a DNS lookup). */
export function urlProblem(raw: string): string | null {
	let url: URL;
	try {
		url = new URL(raw);
	} catch {
		return 'Enter a full URL, like https://example.com/hook';
	}
	if (url.protocol !== 'https:' && !(dev && url.protocol === 'http:'))
		return 'Use an https:// address';
	if (url.username || url.password) return 'Leave the user name and password out of the URL';
	return null;
}

/** Null when it's safe to send to; otherwise why not. Resolves the host name. */
export async function targetProblem(raw: string): Promise<string | null> {
	const bad = urlProblem(raw);
	if (bad) return bad;
	if (dev) return null;
	const host = new URL(raw).hostname.replace(/^\[|\]$/g, '');
	const addresses = isIP(host)
		? [host]
		: await lookup(host, { all: true }).then(
				(r) => r.map((a) => a.address),
				() => []
			);
	if (!addresses.length) return 'That host name does not resolve';
	if (addresses.some(isPrivateAddress)) return 'That address is on a private network';
	return null;
}
