<script lang="ts">
	import './layout.css';
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import { ModeWatcher } from 'mode-watcher';
	import { Toaster } from '#lib/components/ui/sonner/index.js';
	import ConfirmHost from '#lib/components/app/ConfirmHost.svelte';
	import Reader from '#lib/components/reader/Reader.svelte';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	// "Today" depends on where you are, so tell the server your time zone
	onMount(() => {
		const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
		const current = document.cookie.match(/(?:^|; )tz=([^;]*)/)?.[1];
		if (tz && decodeURIComponent(current ?? '') !== tz) {
			document.cookie = `tz=${encodeURIComponent(tz)}; path=/; max-age=31536000; samesite=lax`;
			void invalidateAll();
		}
	});
</script>

<ModeWatcher />
<Toaster position="bottom-right" richColors />
<ConfirmHost />
<Tooltip.Provider delayDuration={300}>
	{@render children()}
	<Reader />
</Tooltip.Provider>
