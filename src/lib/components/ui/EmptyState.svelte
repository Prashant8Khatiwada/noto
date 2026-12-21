<script lang="ts">
	import type { Component, Snippet } from 'svelte';

	type Props = { icon: Component<{ class?: string }>; title: string; children?: Snippet };
	let { icon: Icon, title, children }: Props = $props();
</script>

<div
	class="flex flex-col items-center rounded-xl border border-dashed border-zinc-300 px-6 py-10 text-center"
>
	<div class="mb-3 rounded-full bg-zinc-100 p-3 text-zinc-500"><Icon class="size-5" /></div>
	<p class="text-sm font-medium text-zinc-800">{title}</p>
	{#if children}<div class="mt-1 max-w-sm text-sm text-zinc-500">{@render children()}</div>{/if}
</div>
