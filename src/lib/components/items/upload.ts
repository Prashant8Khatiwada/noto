import { resolve } from '$app/paths';
import { toast } from 'svelte-sonner';

/** Uploads a file and returns the Markdown to put in the text, or null (with a toast). */
export async function uploadAsMarkdown(file: File): Promise<string | null> {
	const body = new FormData();
	body.set('file', file);
	try {
		const res = await fetch(resolve('/(app)/files'), { method: 'POST', body });
		const data = (await res.json().catch(() => ({}))) as {
			url?: string;
			name?: string;
			mime?: string;
			message?: string;
		};
		if (!res.ok || !data.url) {
			toast.error(data.message ?? 'Could not upload that file.');
			return null;
		}
		const label = (data.name ?? 'file').replace(/[[\]]/g, '');
		return data.mime?.startsWith('image/') ? `![${label}](${data.url})` : `[${label}](${data.url})`;
	} catch {
		toast.error('Could not upload that file.');
		return null;
	}
}

/** Files from a paste or drop event, if any. */
export const filesOf = (e: ClipboardEvent | DragEvent) => [
	...(('clipboardData' in e ? e.clipboardData : e.dataTransfer)?.files ?? [])
];
