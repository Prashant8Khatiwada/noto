<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils.js';

	// One card, rows separated by dividers. Rows bring their own padding (px-4 py-3).
	let {
		children,
		label,
		class: className
	}: { children: Snippet; label?: string; class?: string } = $props();
</script>

<ul
	aria-label={label}
	class={cn('divide-y overflow-hidden rounded-xl border bg-card shadow-xs', className)}
>
	{@render children()}
</ul>
