<script lang="ts">
	import { cn, type WithElementRef } from '#lib/utils.js';
	import type { HTMLAttributes } from 'svelte/elements';

	// The part that scrolls, so the header and the buttons stay put. Its parent
	// (often a form) must be `flex min-h-0 flex-col`.
	let {
		ref = $bindable(null),
		class: className,
		children,
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLDivElement>> = $props();
</script>

<div
	bind:this={ref}
	data-slot="dialog-body"
	class={cn('-mx-6 min-h-0 flex-1 overflow-y-auto px-6 pt-1 pb-6', className)}
	{...restProps}
>
	{@render children?.()}
</div>
