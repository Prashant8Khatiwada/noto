// Notes to read from anywhere: opening one whole, and putting one on a step of a road.
import { resolve } from '$app/paths';
import { toast } from 'svelte-sonner';
import { ui } from '#lib/components/app/ui-state.svelte.js';
import { read } from '#lib/components/reader/reader.svelte.js';

type Named = { id: string; name: string };
/** The dialog in the layout: a step looks for a note, or a note for a step. */
export const attaching = $state({
	open: false,
	step: null as (Named & { threadId: string | null; has: string[] }) | null,
	note: null as Named | null
});
export function noteForStep(step: Named & { threadId: string | null; has: string[] }) {
	attaching.step = step;
	attaching.note = null;
	attaching.open = true;
}
export function stepForNote(id: string, name: string) {
	attaching.note = { id, name };
	attaching.step = null;
	attaching.open = true;
}

type Note = { id: string; body: string; title: string; text: string; createdAt: string };
async function whole(id: string): Promise<Note | null> {
	try {
		const res = await fetch(resolve('/(app)/reading/[id]', { id }));
		if (!res.ok || res.redirected) throw new Error('Not there');
		return (await res.json()) as Note;
	} catch {
		toast.error('That note could not be opened.');
		return null;
	}
}
/** In the reader. */
export async function openNote(id: string) {
	const note = await whole(id);
	if (note)
		read({ kind: 'text', title: note.title, text: note.text || note.title, doc: `note:${id}` });
}
/** As a note, where it can be changed. */
export async function editNote(id: string) {
	const note = await whole(id);
	if (!note) return;
	// eslint-disable-next-line svelte/prefer-svelte-reactivity -- never changed
	const createdAt = new Date(note.createdAt);
	ui.note = { id, body: note.body, createdAt };
	ui.noteOpen = true;
}
