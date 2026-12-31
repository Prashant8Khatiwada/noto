import { request as http, type IncomingMessage } from 'node:http';
import { request as https } from 'node:https';
import { dev } from '$app/env';
import { mayFrame } from '#lib/framing.js';
import { MAX_FILE_BYTES } from '#lib/server/repositories/attachments.js';
import { publicOnly } from '#lib/server/public-only.js';
import { targetProblem } from '#lib/server/webhook-target.js';

// Pages of other sites, for the reader: whether one can be shown in a frame (only its
// headers are read), and its text for the sites that can't. Also the pictures of a page that
// was pasted.

/** The usual browser line, with who we are: a site that doesn't want us can say so. */
const WHO = 'Mozilla/5.0 (compatible; Sketchroad/1)';

function get(url: string, accept: string) {
	return new Promise<IncomingMessage>((resolve, reject) => {
		const req = (url.startsWith('https:') ? https : http)(
			url,
			{
				headers: { accept, 'user-agent': WHO },
				lookup: publicOnly,
				signal: AbortSignal.timeout(8000)
			},
			resolve
		);
		req.on('error', reject);
		req.end();
	});
}

const PAGE = { accept: 'text/html', type: /^text\/html|^application\/xhtml/i };
const PICTURE = {
	accept: 'image/png,image/jpeg,image/gif,image/webp',
	type: /^image\/(png|jpeg|gif|webp)\b/i
};

/** What's at an address, past its redirects. Null when it's no such thing, or none of theirs. */
async function open(url: string, ours: string, what = PAGE) {
	let at = url;
	for (let hop = 0; hop < 5; hop++) {
		// the usual ports only: this is for reading pages, not for knocking on doors
		if (!dev && new URL(at).port) return null;
		if (new URL(at).origin === ours || (await targetProblem(at))) return null;
		const res = await get(at, what.accept);
		const { statusCode: status = 0, headers } = res;
		if (status === 200 && what.type.test(headers['content-type'] ?? '')) return { res, at };
		res.destroy();
		if (status < 300 || status >= 400 || !headers.location) return null;
		at = new URL(headers.location, at).href;
	}
	return null;
}

async function ask(url: string, ours: string): Promise<boolean> {
	const page = await open(url, ours);
	page?.res.destroy();
	return !!page && mayFrame(page.res.headers, ours);
}

/** All of what was sent, or null when that's more than `most`. */
async function bodyOf(res: IncomingMessage, most: number) {
	const parts: Buffer[] = [];
	let size = 0;
	for await (const part of res as AsyncIterable<Buffer>) {
		size += part.length;
		if (size > most) {
			res.destroy();
			return null;
		}
		parts.push(part);
	}
	return Buffer.concat(parts);
}

/** A picture of another site, as a file. */
export async function pictureOf(url: string, ours: string): Promise<File | null> {
	try {
		const found = await open(url, ours, PICTURE);
		const data = found && (await bodyOf(found.res, MAX_FILE_BYTES));
		if (!data?.length) return null;
		const type = PICTURE.type.exec(found!.res.headers['content-type']!)![0].toLowerCase();
		return new File([data], new URL(url).pathname.split('/').at(-1) || 'picture', { type });
	} catch {
		return null;
	}
}

const MOST = 3_000_000;
/** The page as it was sent, for one reader who asked for it. Nothing of it is kept. */
export async function pageOf(url: string, ours: string) {
	try {
		const page = await open(url, ours);
		if (!page) return null;
		const all = await bodyOf(page.res, MOST);
		if (!all) return null;
		const named =
			/charset=["']?([\w-]+)/i.exec(page.res.headers['content-type'] ?? '') ??
			/<meta[^>]+charset=["']?([\w-]+)/i.exec(all.subarray(0, 2048).toString('latin1'));
		let html: string;
		try {
			html = new TextDecoder(named?.[1] ?? 'utf-8').decode(all);
		} catch {
			html = all.toString('utf8');
		}
		return { url: page.at, html };
	} catch {
		return null;
	}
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
