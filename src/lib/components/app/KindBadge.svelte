<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils.js';
	import { humanize, toneFor } from './tones.js';

	/** value picks the color (e.g. 'LEARNING', 'OPEN'); children override the text */
	let { value, children }: { value: string; children?: Snippet } = $props();
</script>

<span
	class={cn(
		'inline-flex h-5 items-center rounded-full px-2 text-[11px] font-medium whitespace-nowrap',
		toneFor(value)
	)}
>
	{#if children}{@render children()}{:else}{humanize(value)}{/if}
</span>
