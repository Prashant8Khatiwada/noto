<script lang="ts">
	import type { Snippet } from 'svelte';

	// One group of settings: what it's about on the left, the settings on the right. No box
	// around it: the line between two groups is enough.
	type Props = { title: string; description?: string; children: Snippet };
	let { title, description, children }: Props = $props();
	const id = $props.id();
</script>

<section
	aria-labelledby={id}
	class="grid grid-cols-[minmax(0,1fr)] gap-x-14 gap-y-5 py-9 md:grid-cols-[15rem_minmax(0,1fr)]"
>
	<div>
		<h2 {id} class="text-base leading-6 font-semibold">{title}</h2>
		{#if description}
			<p class="mt-1.5 text-sm leading-6 text-pretty text-muted-foreground">{description}</p>
		{/if}
	</div>
	<div class="grid grid-cols-[minmax(0,1fr)] content-start gap-6">{@render children()}</div>
</section>
