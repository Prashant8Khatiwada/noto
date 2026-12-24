// What a reader ticked on a published roadmap. Without an account it's kept in this
// browser only; adding the roadmap to their own takes it along.
import { SvelteSet } from 'svelte/reactivity';
import { readTicks } from '#lib/published.js';

const name = (slug: string) => `noto-road:${slug}`;

export function storedTicks(slug: string): string[] {
	try {
		return readTicks(JSON.parse(localStorage.getItem(name(slug)) ?? '[]'));
	} catch {
		return []; // storage is off, or holds something else
	}
}

/** With a slug the ticks are kept; without one (a preview) they're only for looking. */
export function readerTicks(slug?: string) {
	const done = new SvelteSet<string>();
	return {
		done,
		/** Once in the browser: what was ticked before. */
		load() {
			if (slug) for (const k of storedTicks(slug)) done.add(k);
		},
		set(keys: string[], on: boolean) {
			for (const k of keys)
				if (on) done.add(k);
				else done.delete(k);
			if (!slug) return;
			try {
				localStorage.setItem(name(slug), JSON.stringify([...done]));
			} catch {
				// private window: it works until the tab closes
			}
		}
	};
}
export type ReaderTicks = ReturnType<typeof readerTicks>;
