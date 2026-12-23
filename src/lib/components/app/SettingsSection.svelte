<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils.js';

	// One settings topic: what it is on the left, its controls in a card on the right.
	type Props = {
		/** id of the heading */
		id: string;
		title: string;
		/** one or two short sentences */
		description?: string;
		/** deleting things: the card gets a red edge */
		danger?: boolean;
		children: Snippet;
	};
	let { id, title, description, danger = false, children }: Props = $props();
</script>

<section
	class="grid gap-x-10 gap-y-4 border-t py-8 first:border-t-0 first:pt-0 lg:grid-cols-[17rem_minmax(0,1fr)]"
	aria-labelledby={id}
>
	<div>
		<h2 {id} class="font-semibold">{title}</h2>
		{#if description}
			<p class="mt-1 text-sm text-pretty text-muted-foreground">{description}</p>
		{/if}
	</div>
	<div class={cn('min-w-0 rounded-xl border bg-card shadow-xs', danger && 'border-destructive/30')}>
		{@render children()}
	</div>
</section>
