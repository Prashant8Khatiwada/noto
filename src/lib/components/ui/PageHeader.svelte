<script lang="ts">
	import type { Snippet } from 'svelte';

	type Props = { title: string; description?: string; actions?: Snippet; meta?: Snippet };
	let { title, description, actions, meta }: Props = $props();
</script>

<header class="mb-6 flex flex-wrap items-start justify-between gap-4">
	<div class="min-w-0">
		<h1 class="text-2xl font-semibold tracking-tight text-zinc-900">{title}</h1>
		{#if description}<p class="mt-1 text-sm text-zinc-500">{description}</p>{/if}
		{#if meta}<div class="mt-2 flex flex-wrap items-center gap-2 text-sm text-zinc-500">
				{@render meta()}
			</div>{/if}
	</div>
	{#if actions}<div class="flex items-center gap-2">{@render actions()}</div>{/if}
</header>
