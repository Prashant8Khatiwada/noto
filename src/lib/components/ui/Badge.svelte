<script lang="ts">
	import type { Snippet } from 'svelte';
	import { humanize, toneFor } from './tones.js';

	/** value picks the color (e.g. 'LEARNING', 'OPEN'); children override the text */
	let { value, children }: { value: string; children?: Snippet } = $props();
</script>

<span
	class="inline-flex items-center rounded-md px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap ring-1 ring-inset {toneFor(
		value
	)}"
>
	{#if children}{@render children()}{:else}{humanize(value)}{/if}
</span>
