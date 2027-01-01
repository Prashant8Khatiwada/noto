<script lang="ts">
	// A video in the reader: its site's own player, or the browser's for a file.
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import { videoOf } from '#lib/video.js';

	let { url, title }: { url: string; title: string } = $props();
	const video = $derived(videoOf(url));
	let loaded = $state(false);
	let failed = $state(false);
</script>

<div class="relative grid min-h-0 flex-1 place-items-center bg-black text-white" data-player>
	{#if video?.file && failed}
		<div class="max-w-md p-8 text-center">
			<h2 class="text-lg font-semibold">This video can’t be played here</h2>
			<p class="mt-2 text-[15px] leading-7 text-white/70">
				The file may be gone, or of a kind your browser doesn’t know. Try it in a new tab.
			</p>
		</div>
	{:else if video?.file}
		<!-- svelte-ignore a11y_media_has_caption -->
		<video
			src={video.src}
			controls
			autoplay
			playsinline
			class="absolute inset-0 size-full object-contain"
			onerror={() => (failed = true)}
		></video>
	{:else if video}
		{#if !loaded}
			<div role="status" aria-label="Opening">
				<LoaderCircle class="size-6 animate-spin text-white/60" />
			</div>
		{/if}
		<!-- it may run its own scripts, but can't take this page anywhere; YouTube only plays when
		it's told which site it is on -->
		<iframe
			src={video.src}
			{title}
			class="absolute inset-0 size-full border-0"
			sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-popups-to-escape-sandbox allow-presentation"
			allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
			referrerpolicy="strict-origin-when-cross-origin"
			onload={() => (loaded = true)}
		></iframe>
	{/if}
</div>
