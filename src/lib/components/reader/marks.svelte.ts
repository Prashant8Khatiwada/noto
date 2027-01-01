// The marks of the text that's open, and how long it was read before. Shown at once, saved behind.
import { resolve } from '$app/paths';
import { toast } from 'svelte-sonner';
import type { Finished, Mark, Marker, StoppedAt } from '#lib/marks.js';
import type { Pace, Read } from '#lib/pace.js';
import { beginText, setPace } from './pace.svelte.js';

export const marks = $state({
	doc: '',
	title: '',
	/** they're here: before that nothing is known of the place either */
	loaded: false,
	/** where they stopped last time */
	place: null as StoppedAt | null,
	list: [] as Mark[],
	/** read so far this time, in seconds */
	seconds: 0,
	/** read to the end so often */
	times: 0,
	/** how the last of them went */
	last: null as Finished | null,
	/** it was asked for, whether it came or not */
	tried: false,
	/** just finished: there's no place to come back to */
	over: false,
	/** goes up whenever time was saved: a list of it is old then */
	saved: 0
});

const path = () => resolve('/(app)/reading/marks');
// one after the other: a mark is made before its note arrives
let queue: Promise<unknown> = Promise.resolve();
function send(method: 'POST' | 'DELETE', body: unknown): Promise<void> {
	const text = JSON.stringify(body);
	const sent = queue.then(async () => {
		const res = await fetch(path(), {
			method,
			headers: { 'content-type': 'application/json' },
			body: text
		});
		if (!res.ok || res.redirected) throw new Error('Not saved');
	});
	queue = sent.catch(() => {});
	return sent;
}

// Going back to a text at once is quicker than its place is saved.
// eslint-disable-next-line svelte/prefer-svelte-reactivity -- only looked up when one is opened
const places = new Map<string, StoppedAt | null>();
export function stoppedAt(doc: string, place: StoppedAt | null) {
	places.set(doc, place);
	// the page may be closing: it has to outlive it
	void fetch(resolve('/(app)/reading/place'), {
		method: 'POST',
		keepalive: true,
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ doc, place })
	}).catch(() => {});
}

// ---- time: every bit is added to what's saved. One that couldn't be saved goes with the next.
// eslint-disable-next-line svelte/prefer-svelte-reactivity -- not shown
const unsaved = new Map<string, number>();
// eslint-disable-next-line svelte/prefer-svelte-reactivity -- not shown
const saving = new Set<Promise<void>>();
export function addTime(doc: string, title: string, seconds: number) {
	beginText(doc);
	if (marks.doc === doc) marks.seconds += seconds;
	const all = (unsaved.get(doc) ?? 0) + seconds;
	const now = Math.min(900, all);
	unsaved.set(doc, all - now);
	// the page may be closing: it has to outlive it
	const sent = fetch(resolve('/(app)/reading/time'), {
		method: 'POST',
		keepalive: true,
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ doc, title, seconds: now })
	})
		.then((res) => {
			if (!res.ok || res.redirected) throw new Error('Not saved');
			marks.saved++;
		})
		.catch(() => void unsaved.set(doc, (unsaved.get(doc) ?? 0) + now))
		.finally(() => saving.delete(sent));
	saving.add(sent);
}

/** A piece of it was read, for their pace. One that isn't saved is no loss. */
export function learnPace(doc: string, read: Read) {
	const sent = fetch(resolve('/(app)/reading/pace'), {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ doc, ...read })
	})
		.then(() => {})
		.catch(() => {})
		.finally(() => saving.delete(sent));
	saving.add(sent);
}

/** Read to the end; what's still being saved comes first. */
export async function finishRead(doc: string, title: string) {
	await Promise.all(saving);
	const res = await fetch(resolve('/(app)/reading/finish'), {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ doc, title })
	});
	if (!res.ok || res.redirected) throw new Error('Not saved');
	const { pace, last } = (await res.json()) as { pace: Pace; last: Finished };
	setPace(pace);
	places.set(doc, null);
	marks.saved++;
	if (marks.doc !== doc) return;
	marks.over = true;
	marks.seconds = 0;
	marks.times++;
	marks.last = last;
}

/** What belongs to this text; `doc` '' = nobody is signed in, or it's a picture. */
export function openMarks(doc: string, title: string): () => void {
	Object.assign(marks, {
		doc,
		title,
		loaded: false,
		tried: false,
		over: false,
		place: null,
		list: [],
		seconds: 0,
		times: 0,
		last: null
	});
	const stop = new AbortController();
	if (doc)
		// closed a moment ago: first what was read then is saved, or it would be missing
		Promise.all(saving)
			.then(() => fetch(`${path()}?doc=${encodeURIComponent(doc)}`, { signal: stop.signal }))
			.then(async (res) => {
				if (!res.ok || res.redirected) throw new Error('Not now');
				const had = (await res.json()) as {
					marks: Mark[];
					seconds: number;
					times: number;
					last: Finished | null;
					place: StoppedAt | null;
				};
				// one made while this was on its way stays
				marks.list = [
					...had.marks,
					...marks.list.filter((m) => !had.marks.some((x) => x.id === m.id))
				];
				marks.seconds += had.seconds + (unsaved.get(doc) ?? 0);
				marks.place = places.has(doc) ? places.get(doc)! : had.place;
				marks.times = had.times;
				marks.last = had.last;
				marks.loaded = marks.tried = true;
			})
			.catch(() => {
				if (stop.signal.aborted) return;
				marks.tried = true;
				toast.error('Your marks could not be loaded.');
			});
	return () => stop.abort();
}

/** Shown at once; its id. */
export function addMark(mark: Omit<Mark, 'id'>): string {
	const { doc, title } = marks;
	const made: Mark = { ...mark, id: crypto.randomUUID() };
	marks.list.push(made);
	send('POST', { ...made, doc, title }).catch(() => {
		marks.list = marks.list.filter((m) => m.id !== made.id);
		toast.error('That mark could not be saved.');
	});
	return made.id;
}

/** Another colour, or what's written about it. */
export function changeMark(id: string, change: { color?: Marker; note?: string }) {
	const mark = marks.list.find((m) => m.id === id);
	if (!mark) return;
	const was = { color: mark.color, note: mark.note };
	const next = { ...was, ...change };
	if (next.color === was.color && next.note === was.note) return;
	Object.assign(mark, next);
	send('POST', { ...$state.snapshot(mark), doc: marks.doc, title: marks.title }).catch(() => {
		// what was written stays, to be copied or tried again
		mark.color = was.color;
		toast.error('That could not be saved. Try again.');
	});
}

export async function removeMark(id: string, quiet = false) {
	const mark = marks.list.find((m) => m.id === id);
	if (!mark) return;
	const { doc } = marks;
	const had = $state.snapshot(mark);
	marks.list = marks.list.filter((m) => m.id !== id);
	if (had.note && !quiet)
		toast('Highlight and note removed', {
			action: { label: 'Undo', onClick: () => marks.doc === doc && addMark(had) }
		});
	try {
		await send('DELETE', { id });
	} catch {
		marks.list.push(mark);
		toast.error('That did not work. Try again.');
	}
}
