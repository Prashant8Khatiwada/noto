<script lang="ts">
	// The finished road as a picture: look at it, choose what's on it, save or share it.
	import { onMount } from 'svelte';
	import Download from '@lucide/svelte/icons/download';
	import Share2 from '@lucide/svelte/icons/share-2';
	import { toast } from 'svelte-sonner';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import { cn } from '#lib/utils.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let days = $state(true);
	let photos = $state(true);
	const src = $derived(
		resolve('/(app)/roadmap/[id]/keepsake/picture.png', { id: page.params.id! }) +
			`?days=${days ? 1 : 0}&photos=${photos ? 1 : 0}`
	);
	const file = $derived(
		`${data.title.replace(/[^\p{L}\p{N}\p{M} ]/gu, '').trim() || 'My road'}.png`
	);

	let ready = $state('');
	let img = $state<HTMLImageElement>();
	$effect(() => {
		// it can be there before the page is
		if (img?.complete && img.naturalWidth) ready = src;
	});

	// phones can hand a picture to other apps; elsewhere it's saved
	let canShare = $state(false);
	onMount(() => {
		const probe = new File([''], 'x.png', { type: 'image/png' });
		canShare = !!navigator.canShare?.({ files: [probe] });
	});
	let busy = $state(false);
	async function share() {
		busy = true;
		try {
			const blob = await (await fetch(src)).blob();
			await navigator.share({ files: [new File([blob], file, { type: 'image/png' })] });
		} catch (e) {
			if (!(e instanceof Error && e.name === 'AbortError'))
				toast.error('That did not work. Save the picture instead.');
		}
		busy = false;
	}
</script>

<PageHeader
	title="You got there"
	tabTitle="Keepsake: {data.title}"
	description="{data.title}, walked to the end. A picture to keep, or to show someone."
>
	{#snippet actions()}
		{#if canShare}
			<Button variant="outline" disabled={busy} onclick={share}><Share2 /> Share</Button>
		{/if}
		<Button href={src} download={file}><Download /> Save the picture</Button>
	{/snippet}
</PageHeader>

<div class="grid items-start gap-x-12 gap-y-8 lg:grid-cols-[minmax(0,46rem)_16rem]">
	<!-- it is on paper, in the dark too -->
	<div
		class="relative min-h-96 overflow-hidden rounded-xl border bg-[#f8fafc]"
		aria-busy={ready !== src}
	>
		<img
			bind:this={img}
			{src}
			alt="The road “{data.title}”, drawn by hand, every stop ticked"
			class={cn(
				'block h-auto w-full transition-opacity duration-500',
				ready !== src && 'opacity-30'
			)}
			onload={() => (ready = src)}
			onerror={() => toast.error('The picture could not be drawn. Try again.')}
		/>
		{#if !ready}
			<p class="absolute inset-0 grid place-items-center font-hand text-lg text-[#64708a]">
				Drawing it…
			</p>
		{/if}
	</div>
	<div class="grid gap-5 max-lg:order-first max-sm:gap-4">
		<label class="flex items-center justify-between gap-4 text-[15px]">
			With the days
			<Switch bind:checked={days} />
		</label>
		{#if data.photos}
			<label class="flex items-center justify-between gap-4 text-[15px]">
				With your photos
				<Switch bind:checked={photos} />
			</label>
		{:else}
			<p class="text-sm leading-6 text-muted-foreground">
				A photo on a stop’s page, or in a reply to it, shows up here too.
			</p>
		{/if}
	</div>
</div>
