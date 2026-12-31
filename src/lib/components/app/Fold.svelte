<script lang="ts">
	// What opens and closes under a line, softly. It stays in the page while closed, so typed
	// values survive, but can't be seen, clicked or reached with Tab.
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils.js';

	let {
		open,
		children,
		id,
		class: className
	}: { open: boolean; children: Snippet; id?: string; class?: string } = $props();
</script>

<div
	{id}
	data-fold
	inert={!open}
	class={cn(
		'grid transition-[grid-template-rows,opacity,visibility] duration-250 ease-out motion-reduce:transition-none',
		open ? 'visible grid-rows-[1fr] opacity-100' : 'invisible grid-rows-[0fr] opacity-0'
	)}
>
	<!-- a margin around what's cut off, for focus rings -->
	<div class="min-h-0 min-w-0 overflow-clip [overflow-clip-margin:4px]">
		<div class={className}>{@render children()}</div>
	</div>
</div>
