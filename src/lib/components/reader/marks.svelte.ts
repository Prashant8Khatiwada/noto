// The marks of the text that's open, and how long it was read before. Shown at once, saved behind.
import { resolve } from '$app/paths';
import { toast } from 'svelte-sonner';
import type { Mark, Marker } from '#lib/marks.js';

export const marks = $state({
	doc: '',
	title: '',
	list: [] as Mark[],
	/** read so far, in seconds */
	seconds: 0,
	/** goes up whenever time was saved: a list of it is old then */
	saved: 0
});

const path = () => resolve('/(app)/reading/marks');
async function send(method: 'POST' | 'DELETE', body: unknown) {
	const res = await fetch(path(), {
		method,
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(body)
	});
	if (!res.ok || res.redirected) throw new Error('Not saved');
}

/** What belongs to this text; `doc` '' = nobody is signed in, or it's a picture. */
export function openMarks(doc: string, title: string): () => void {
	Object.assign(marks, { doc, title, list: [], seconds: 0 });
	const stop = new AbortController();
	if (doc)
		fetch(`${path()}?doc=${encodeURIComponent(doc)}`, { signal: stop.signal })
			.then(async (res) => {
				if (!res.ok || res.redirected) throw new Error('Not now');
				const had = (await res.json()) as { marks: Mark[]; seconds: number };
				// one made while this was on its way stays
				marks.list = [
					...had.marks,
					...marks.list.filter((m) => !had.marks.some((x) => x.id === m.id))
				];
				marks.seconds += had.seconds;
			})
			.catch(() => {
				if (!stop.signal.aborted) toast.error('Your marks could not be loaded.');
			});
	return () => stop.abort();
}

export async function addMark(mark: Omit<Mark, 'id'>) {
	const { doc, title } = marks;
	const made: Mark = { ...mark, id: crypto.randomUUID() };
	marks.list.push(made);
	try {
		await send('POST', { ...made, doc, title });
	} catch {
		marks.list = marks.list.filter((m) => m.id !== made.id);
		toast.error('That mark could not be saved.');
	}
}

export async function recolour(id: string, color: Marker) {
	const mark = marks.list.find((m) => m.id === id);
	if (!mark || mark.color === color) return;
	const was = mark.color;
	mark.color = color;
	try {
		await send('POST', { ...$state.snapshot(mark), doc: marks.doc, title: marks.title });
	} catch {
		mark.color = was;
		toast.error('That did not work. Try again.');
	}
}

export async function removeMark(id: string) {
	const mark = marks.list.find((m) => m.id === id);
	if (!mark) return;
	marks.list = marks.list.filter((m) => m.id !== id);
	try {
		await send('DELETE', { id });
	} catch {
		marks.list.push(mark);
		toast.error('That did not work. Try again.');
	}
}
