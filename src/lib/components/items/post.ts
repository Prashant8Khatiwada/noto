import { deserialize } from '$app/forms';
import { invalidateAll } from '$app/navigation';
import { resolve } from '$app/paths';
import { toast } from 'svelte-sonner';
import { celebrate } from '#lib/components/streak/moment.svelte.js';

export type ItemAction =
	| 'status'
	| 'move'
	| 'file'
	| 'addStep'
	| 'reply'
	| 'saveNote'
	| 'sticky'
	| 'road'
	| 'attach'
	| 'convert'
	| 'edit'
	| 'decide'
	| 'delete'
	| 'capture';

function toFormData(fields: Record<string, string>) {
	const fd = new FormData();
	for (const [k, v] of Object.entries(fields)) fd.set(k, v);
	return fd;
}

/** Posts to one of the shared /items actions. Returns the action's data, or null on failure. */
export async function sendItem(
	action: ItemAction,
	fields: Record<string, string> | FormData,
	/** the page is closing: let the request outlive it */
	keepalive = false
): Promise<Record<string, unknown> | null> {
	const body = fields instanceof FormData ? fields : toFormData(fields);
	try {
		const res = await fetch(`${resolve('/(app)/items')}?/${action}`, {
			method: 'POST',
			body,
			keepalive,
			headers: { 'x-sveltekit-action': 'true' }
		});
		const result = deserialize(await res.text());
		if (result.type === 'redirect') {
			// session expired
			window.location.href = result.location;
			return null;
		}
		if (result.type === 'failure') {
			const msg = result.data?.itemError ?? result.data?.captureError;
			toast.error(typeof msg === 'string' ? msg : 'That did not work');
			return null;
		}
		if (result.type === 'error') throw new Error('Server error');
		return result.data ?? {};
	} catch {
		toast.error('Something went wrong. Please try again.');
		return null;
	}
}

/** The same from anywhere (menus, checkboxes), then refreshes the page's data. */
export async function postItem(
	action: ItemAction,
	fields: Record<string, string> | FormData,
	success?: string
): Promise<Record<string, unknown> | null> {
	const data = await sendItem(action, fields);
	if (!data) return null;
	await invalidateAll();
	if (!celebrate(data) && success) toast.success(success);
	return data;
}
