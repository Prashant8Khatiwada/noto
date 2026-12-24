import { beforeNavigate, goto } from '$app/navigation';
import { confirm } from './confirm.svelte.js';

/**
 * Asks before a page with something unsaved is left. Call it while the component is
 * made; set `leaving` when the form is sent.
 */
export function guardUnsaved(dirty: () => boolean, lost: string) {
	const state = { leaving: false };
	beforeNavigate(({ cancel, to, willUnload }) => {
		if (state.leaving || !dirty()) return;
		cancel(); // when the tab closes, the browser asks by itself
		if (willUnload || !to) return;
		void confirm({
			title: 'Leave without saving?',
			description: lost,
			confirmLabel: 'Leave',
			destructive: true
		}).then((yes) => {
			if (!yes) return;
			state.leaving = true;
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- where they were going
			void goto(to.url);
		});
	});
	return state;
}
