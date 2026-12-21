<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = {
		title: string;
		/** One line explaining what this page is for */
		description?: string;
		actions?: Snippet;
		meta?: Snippet;
	};
	let { title, description, actions, meta }: Props = $props();
</script>

<svelte:head><title>{title} · Noto</title></svelte:head>

<header class="mb-6 flex flex-wrap items-start justify-between gap-4">
	<div class="max-w-2xl min-w-0">
		<h1 class="text-2xl font-semibold tracking-tight">{title}</h1>
		{#if description}<p class="mt-1 text-sm text-muted-foreground">{description}</p>{/if}
		{#if meta}<div class="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
				{@render meta()}
			</div>{/if}
	</div>
	{#if actions}<div class="flex items-center gap-2">{@render actions()}</div>{/if}
</header>
