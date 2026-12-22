import { deserialize } from '$app/forms';
import { invalidateAll } from '$app/navigation';
import { resolve } from '$app/paths';
import { toast } from 'svelte-sonner';

export type ItemAction = 'status' | 'move' | 'file' | 'addStep' | 'delete' | 'capture';

/**
 * Posts to one of the shared /items actions from anywhere (menus, checkboxes),
 * then refreshes the page's data. Returns the action's data, or null on failure.
 */
export async function postItem(
	action: ItemAction,
	fields: Record<string, string>,
	success?: string
): Promise<Record<string, unknown> | null> {
	const body = new FormData();
	for (const [k, v] of Object.entries(fields)) body.set(k, v);
	try {
		const res = await fetch(`${resolve('/(app)/items')}?/${action}`, {
			method: 'POST',
			body,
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
		await invalidateAll();
		if (success) toast.success(success);
		return result.data ?? {};
	} catch {
		toast.error('Something went wrong. Please try again.');
		return null;
	}
}
