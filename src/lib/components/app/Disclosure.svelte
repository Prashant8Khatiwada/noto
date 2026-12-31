<script lang="ts">
	// Extra detail behind one line, at the foot of a settings section.
	import type { Snippet } from 'svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { cn } from '#lib/utils.js';
	import Fold from './Fold.svelte';

	let { title, children }: { title: string; children: Snippet } = $props();
	let open = $state(false);
</script>

<div class="text-sm">
	<button
		type="button"
		aria-expanded={open}
		class="flex w-fit items-center gap-1.5 rounded text-left font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
		onclick={() => (open = !open)}
	>
		<ChevronRight
			class={cn(
				'size-4 text-muted-foreground transition-transform duration-250',
				open && 'rotate-90'
			)}
		/>
		{title}
	</button>
	<Fold {open} class="grid gap-3 pt-3 text-muted-foreground">{@render children()}</Fold>
</div>
