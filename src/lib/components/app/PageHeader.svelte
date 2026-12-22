<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = {
		title: string;
		/** Browser tab title, if different from the heading */
		tabTitle?: string;
		/** At most one short sentence, for top-level pages */
		description?: string;
		/** Small facts, separated by · */
		meta?: Snippet;
		/** Buttons on the right; at most one primary */
		actions?: Snippet;
	};
	let { title, tabTitle, description, meta, actions }: Props = $props();
</script>

<svelte:head><title>{tabTitle ?? title} · Noto</title></svelte:head>

<header class="mb-8">
	<div class="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
		<div class="max-w-3xl min-w-0">
			<h1 class="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
			{#if description}<p class="mt-1.5 text-sm text-muted-foreground">{description}</p>{/if}
			{#if meta}
				<div
					class="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-muted-foreground"
				>
					{@render meta()}
				</div>
			{/if}
		</div>
		{#if actions}<div class="flex shrink-0 items-center gap-2">{@render actions()}</div>{/if}
	</div>
</header>
