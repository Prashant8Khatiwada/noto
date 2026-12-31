import { deserialize } from '$app/forms';
import { invalidateAll } from '$app/navigation';
import { toast } from 'svelte-sonner';
import { celebrate } from '#lib/components/streak/moment.svelte.js';

/** Posts to a roadmap's actions (`path`) from whichever page it's shown on. */
export async function postRoad(
	path: string,
	action: 'tick' | 'drop' | 'steps' | 'restore',
	fields: Record<string, string>,
	success?: string
): Promise<boolean> {
	const body = new FormData();
	for (const [k, v] of Object.entries(fields)) body.set(k, v);
	try {
		const res = await fetch(`${path}?/${action}`, {
			method: 'POST',
			body,
			headers: { 'x-sveltekit-action': 'true' }
		});
		const result = deserialize(await res.text());
		if (result.type === 'redirect') {
			// session expired
			window.location.href = result.location;
			return false;
		}
		if (result.type === 'error') throw new Error('Server error');
		if (result.type === 'failure') {
			const msg = result.data?.roadError;
			toast.error(typeof msg === 'string' ? msg : 'That did not work');
			return false;
		}
		await invalidateAll();
		if (result.type === 'success') celebrate(result.data);
		if (success) toast.success(success);
		return true;
	} catch {
		toast.error('Something went wrong. Please try again.');
		return false;
	}
}
