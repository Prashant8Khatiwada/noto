import { request as http, type IncomingHttpHeaders } from 'node:http';
import { request as https } from 'node:https';
import { dev } from '$app/env';
import { mayFrame } from '#lib/framing.js';
import { publicOnly } from '#lib/server/public-only.js';
import { targetProblem } from '#lib/server/webhook-target.js';

// Asks a site whether it can be shown inside the reader. Only its headers are read, and
// only yes or no goes back to who asked.

function headersOf(url: string) {
	return new Promise<{ status: number; headers: IncomingHttpHeaders }>((resolve, reject) => {
		const req = (url.startsWith('https:') ? https : http)(
			url,
			{
				headers: { accept: 'text/html', 'user-agent': 'Mozilla/5.0 (compatible; Sketchroad/1)' },
				lookup: publicOnly,
				signal: AbortSignal.timeout(5000)
			},
			(res) => {
				resolve({ status: res.statusCode ?? 0, headers: res.headers });
				res.destroy();
			}
		);
		req.on('error', reject);
		req.end();
	});
}

async function ask(url: string, ours: string): Promise<boolean> {
	let at = url;
	for (let hop = 0; hop < 5; hop++) {
		// the usual ports only: this is for reading pages, not for knocking on doors
		if (!dev && new URL(at).port) return false;
		if (new URL(at).origin === ours || (await targetProblem(at))) return false;
		const { status, headers } = await headersOf(at);
		if (status >= 300 && status < 400 && headers.location) {
			at = new URL(headers.location, at).href;
			continue;
		}
		return (
			status === 200 &&
			/^text\/html|^application\/xhtml/i.test(headers['content-type'] ?? '') &&
			mayFrame(headers, ours)
		);
	}
	return false;
}

const known = new Map<string, { ok: boolean; until: number }>();
const HOURS = 3_600_000;

export async function canFrame(url: string, ours: string): Promise<boolean> {
	const key = url.replace(/#.*$/, '');
	const had = known.get(key);
	if (had && had.until > Date.now()) return had.ok;
	let ok = false;
	let keep = 12 * HOURS;
	try {
		ok = await ask(key, ours);
	} catch {
		keep = HOURS / 60; // not reached just now
	}
	if (known.size >= 1000) known.delete(known.keys().next().value!);
	known.set(key, { ok, until: Date.now() + keep });
	return ok;
}
