<script lang="ts">
	// Extra detail behind one line, at the foot of a settings section.
	import type { Snippet } from 'svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	let { title, children }: { title: string; children: Snippet } = $props();
</script>

<details class="group border-t px-6 py-5 text-sm">
	<summary
		class="flex w-fit cursor-pointer list-none items-center gap-1.5 rounded font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 [&::-webkit-details-marker]:hidden"
	>
		<ChevronRight class="size-4 text-muted-foreground transition-transform group-open:rotate-90" />
		{title}
	</summary>
	<div class="mt-3 grid gap-3 text-muted-foreground">{@render children()}</div>
</details>
