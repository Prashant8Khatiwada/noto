<script lang="ts">
	// One topic of the settings: the way back to the list, its name, and its sections.
	import type { Snippet } from 'svelte';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import { resolve } from '$app/paths';

	let { title, description, children }: { title: string; description?: string; children: Snippet } =
		$props();
</script>

<svelte:head><title>{title} · Settings · Sketchroad</title></svelte:head>

<div class="mx-auto max-w-4xl pt-2 md:pt-4">
	<a
		href={resolve('/(app)/settings')}
		class="-ml-1 inline-flex items-center gap-1.5 rounded-md px-1 py-0.5 text-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
	>
		<ArrowLeft class="size-4" /> All settings
	</a>
	<header class="mt-4 mb-10">
		<h1 class="text-[1.75rem] leading-9 font-semibold tracking-tight">{title}</h1>
		{#if description}
			<p class="mt-3 max-w-2xl text-[15px] leading-7 text-pretty text-muted-foreground">
				{description}
			</p>
		{/if}
	</header>
	<div class="divide-y border-t">{@render children()}</div>
</div>
