// What's open in the reader: a long text of one's own, or a page of another site.
import { resolve } from '$app/paths';
import { splitDocument } from '#lib/docs.js';
import { articleFrom } from '#lib/editor/from-html.js';
import { videoOf, type AboutVideo } from '#lib/video.js';

export type Reading =
	| {
			kind: 'text';
			title: string;
			text: string;
			filesBase?: string;
			plainTags?: boolean;
			/** the heading to begin at (#lists) */
			at?: string;
			/** what it is, for its marks: note:<id> or node:<id>; else known by how it begins */
			doc?: string;
	  }
	| { kind: 'site'; title: string; url: string }
	| { kind: 'picture'; title: string; url: string }
	| { kind: 'pdf'; title: string; url: string }
	| { kind: 'video'; title: string; url: string };

/** One on top of the other: a link in a text opens over it, and Back leads to the text. */
export const reader = $state({
	open: false,
	stack: [] as Reading[],
	/** the texts that are really read, not only looked at: "Start reading" was pressed */
	reading: [] as string[],
	/** gone to the settings from here, to come back to the same line */
	away: null as { href: string; title: string; place: Place | null } | null
});
/** Where one is in a text, whatever its size: a part of it, and how far into that. */
export type Place = { part: number; into: number };

export function read(what: Reading) {
	reader.away = null;
	if (!reader.open) reader.stack = reader.reading = [];
	// a link to a video is played, wherever it was clicked
	reader.stack.push(what.kind === 'site' && videoOf(what.url) ? { ...what, kind: 'video' } : what);
	reader.open = true;
}

// ---- which sites can be shown in it
// (nothing on the page changes with these)
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const asked = new Map<string, Promise<boolean>>();

export function canShow(url: string): Promise<boolean> {
	const before = asked.get(url);
	if (before) return before;
	const answer = fetch(`${resolve('/frame')}?url=${encodeURIComponent(url)}`)
		.then(async (r) => {
			if (!r.ok) throw new Error('Not now');
			return ((await r.json()) as { ok: boolean }).ok;
		})
		.catch(() => {
			asked.delete(url);
			return false;
		});
	asked.set(url, answer);
	return answer;
}

// eslint-disable-next-line svelte/prefer-svelte-reactivity
const videos = new Map<string, Promise<AboutVideo | null>>();
/** The title and picture of a video; null when its site doesn't tell. */
export function aboutVideo(url: string): Promise<AboutVideo | null> {
	if (!videoOf(url)?.about) return Promise.resolve(null);
	const before = videos.get(url);
	if (before) return before;
	const answer = fetch(`${resolve('/frame/video')}?url=${encodeURIComponent(url)}`)
		.then(async (r) => {
			if (!r.ok) throw new Error('Not now');
			return ((await r.json()) as { about: AboutVideo | null }).about;
		})
		.catch(() => {
			videos.delete(url);
			return null;
		});
	videos.set(url, answer);
	return answer;
}

// eslint-disable-next-line svelte/prefer-svelte-reactivity
const texts = new Map<string, Promise<{ title: string; text: string } | null>>();
/** The text of a page that can't be framed; null when there's no getting it. */
export function textOf(url: string) {
	const before = texts.get(url);
	if (before) return before;
	const answer = fetch(`${resolve('/frame/page')}?url=${encodeURIComponent(url)}`)
		.then(async (r) => {
			const { page } = (await r.json()) as { page: { url: string; html: string } | null };
			const text = page && articleFrom(page.html, page.url);
			return text ? splitDocument(text) : null;
		})
		.catch(() => null);
	texts.set(url, answer);
	void answer.then((t) => t ?? texts.delete(url));
	return answer;
}
