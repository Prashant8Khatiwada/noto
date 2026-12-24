<script lang="ts">
	// One option of a pick-one group, drawn as a box you can click anywhere on.
	// For a few options worth seeing side by side; for a longer list use Picker.
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils.js';

	type Props = {
		name: string;
		value: string;
		checked: boolean;
		onchoose: () => void;
		/** Draws the round mark in front */
		mark?: boolean;
		class?: string;
		children: Snippet;
	};
	let { name, value, checked, onchoose, mark = false, class: cls, children }: Props = $props();
</script>

<label
	class={cn(
		'flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 transition-colors has-focus-visible:ring-3 has-focus-visible:ring-ring/50',
		checked ? 'border-primary bg-primary/6' : 'border-border/70 bg-card hover:border-primary/40',
		cls
	)}
>
	<input type="radio" {name} {value} {checked} onchange={onchoose} class="sr-only" />
	{#if mark}
		<span
			class={cn(
				'size-4 shrink-0 rounded-full border',
				checked ? 'border-[5px] border-primary' : 'border-input'
			)}
		></span>
	{/if}
	{@render children()}
</label>
