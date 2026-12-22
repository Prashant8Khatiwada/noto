import { resolve } from '$app/paths';
import { toast } from 'svelte-sonner';
import { SvelteSet } from 'svelte/reactivity';
import { postItem } from './post.js';

// Deleting a line hides it at once and offers Undo; it's only deleted for real
// after a few seconds (or straight away if the page is closed).

const UNDO_MS = 5000;
const hidden = new SvelteSet<string>();
// not shown anywhere, so it needn't be reactive
// eslint-disable-next-line svelte/prefer-svelte-reactivity
const waiting = new Map<string, () => void>();

export const isHidden = (id: string) => hidden.has(id);

export function deleteWithUndo(id: string, message = 'Deleted') {
	hidden.add(id);
	const timer = setTimeout(commit, UNDO_MS);

	function commit() {
		clearTimeout(timer);
		if (!waiting.delete(id)) return;
		void postItem('delete', { id }).finally(() => hidden.delete(id));
	}
	waiting.set(id, commit);

	toast(message, {
		duration: UNDO_MS,
		action: {
			label: 'Undo',
			onClick: () => {
				clearTimeout(timer);
				waiting.delete(id);
				hidden.delete(id);
			}
		}
	});
}

// closing the tab mid-wait still deletes
if (typeof window !== 'undefined') {
	window.addEventListener('pagehide', () => {
		for (const id of waiting.keys()) {
			const body = new FormData();
			body.set('id', id);
			navigator.sendBeacon(`${resolve('/(app)/items')}?/delete`, body);
		}
		waiting.clear();
	});
}
