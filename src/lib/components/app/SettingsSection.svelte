<script lang="ts">
	import type { Snippet } from 'svelte';

	// One group of settings: its name, and right under it what can be set. No box around it.
	type Props = { title: string; description?: string; children: Snippet };
	let { title, description, children }: Props = $props();
	const id = $props.id();
</script>

<section aria-labelledby={id} class="[:is(section,form)+&]:border-t [:is(section,form)+&]:pt-9">
	<h2 {id} class="text-base leading-6 font-semibold">{title}</h2>
	{#if description}
		<p class="mt-1 text-sm leading-6 text-pretty text-muted-foreground">{description}</p>
	{/if}
	<div class="mt-4 grid grid-cols-[minmax(0,1fr)] gap-5">{@render children()}</div>
</section>
