import { onMount } from 'svelte';
import { toast } from 'svelte-sonner';

/** Hands a picture to other apps, where the device can; elsewhere it's saved. Call while a component is made. */
export function pictureSharer() {
	const state = $state({ can: false, busy: false });
	onMount(() => {
		const probe = new File([''], 'x.png', { type: 'image/png' });
		state.can = !!navigator.canShare?.({ files: [probe] });
	});
	return {
		get can() {
			return state.can;
		},
		get busy() {
			return state.busy;
		},
		async share(src: string, name: string) {
			state.busy = true;
			try {
				const res = await fetch(src);
				if (!res.ok) throw new Error('No picture');
				await navigator.share({
					files: [new File([await res.blob()], name, { type: 'image/png' })]
				});
			} catch (e) {
				if (!(e instanceof Error && e.name === 'AbortError'))
					toast.error('That did not work. Save the picture instead.');
			}
			state.busy = false;
		}
	};
}
export const pictureName = (title: string, or: string) =>
	`${title.replace(/[^\p{L}\p{N}\p{M} ]/gu, '').trim() || or}.png`;
