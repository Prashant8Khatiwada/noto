<script lang="ts">
	// One topic of the settings: its name and its sections. The path at the top leads back.
	import type { Snippet } from 'svelte';

	let { title, description, children }: { title: string; description?: string; children: Snippet } =
		$props();
</script>

<svelte:head><title>{title} · Settings · Sketchroad</title></svelte:head>

<div class="mx-auto max-w-4xl pt-2 md:pt-4">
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
