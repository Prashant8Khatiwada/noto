<script lang="ts">
	// A bordered writing box for replies and longer text: the shared rich editor
	// with "/" formatting. Enter on a plain line calls onsubmit (if given).
	import RichText from '#lib/components/editor/RichText.svelte';
	import { cn } from '#lib/utils.js';

	let {
		value = $bindable(''),
		name,
		placeholder,
		label,
		rows = 2,
		autofocus = false,
		class: className,
		onsubmit,
		oncancel
	}: {
		value?: string;
		name?: string;
		placeholder?: string;
		label: string;
		rows?: number;
		autofocus?: boolean;
		class?: string;
		/** Enter on a plain line; without it, Enter always adds a line */
		onsubmit?: () => void;
		oncancel?: () => void;
	} = $props();

	const minHeight = $derived(rows >= 3 ? 'min-h-24' : 'min-h-16');
</script>

<div
	class="rounded-lg border border-input bg-transparent transition-colors focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30"
>
	<RichText
		bind:value
		{name}
		{label}
		{placeholder}
		{autofocus}
		{onsubmit}
		{oncancel}
		class={cn('max-h-[360px] overflow-y-auto px-3 py-2 text-sm', minHeight, className)}
	/>
</div>
