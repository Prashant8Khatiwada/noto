// What's open in the reader: a long text of one's own, or a page of another site.
import { resolve } from '$app/paths';
import { frameUrl } from '#lib/framing.js';

export type Reading =
	| { kind: 'text'; title: string; text: string; filesBase?: string; plainTags?: boolean }
	| { kind: 'site'; title: string; url: string };

/** One on top of the other: a link in a text opens over it, and Back leads to the text. */
export const reader = $state({ open: false, stack: [] as Reading[] });

export function read(what: Reading) {
	if (!reader.open) reader.stack = [];
	reader.stack.push(what);
	reader.open = true;
}

// ---- which sites can be shown in it
// (nothing on the page changes with these two)
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const asked = new Map<string, Promise<boolean>>();
/** Known already: then a click can go straight to a new tab. */
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const refused = new Set<string>();
export const isRefused = (url: string) => refused.has(url);

export function canShow(url: string): Promise<boolean> {
	const before = asked.get(url);
	if (before) return before;
	const answer = fetch(`${resolve('/frame')}?url=${encodeURIComponent(frameUrl(url))}`)
		.then(async (r) => {
			if (!r.ok) throw new Error('Not now');
			const { ok } = (await r.json()) as { ok: boolean };
			if (!ok) refused.add(url);
			return ok;
		})
		.catch(() => {
			asked.delete(url);
			return false;
		});
	asked.set(url, answer);
	return answer;
}
