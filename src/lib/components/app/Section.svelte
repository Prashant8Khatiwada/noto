<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils.js';

	type Props = {
		title: string;
		count?: number;
		/** A ghost sm button or a small link, on the right */
		action?: Snippet;
		children: Snippet;
		class?: string;
	};
	let { title, count, action, children, class: className }: Props = $props();
	const id = $props.id();
</script>

<section aria-labelledby={id} class={cn('min-w-0', className)}>
	<div class="mb-3 flex min-h-8 items-center justify-between gap-3">
		<h2 {id} class="text-sm font-semibold">
			{title}
			{#if count !== undefined}
				<span class="ml-1 font-normal text-muted-foreground tabular-nums">{count}</span>
			{/if}
		</h2>
		{#if action}<div class="flex shrink-0 items-center gap-1">{@render action()}</div>{/if}
	</div>
	{@render children()}
</section>
