<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils.js';

	// One setting: what it is on the left, its control on the right.
	type Props = {
		label: string;
		/** id of the control the label is for */
		for?: string;
		/** a short line under the label */
		hint?: Snippet | string;
		/** the control is a field that needs room, not a switch or a button */
		wide?: boolean;
		children?: Snippet;
	};
	let { label, for: target, hint, wide = false, children }: Props = $props();
</script>

<div
	class={cn(
		'flex gap-x-8 gap-y-3 px-6 py-5',
		wide ? 'flex-col sm:flex-row sm:items-center' : 'flex-wrap items-center'
	)}
>
	<div class={cn('min-w-0 flex-1', !wide && 'basis-56')}>
		<svelte:element
			this={target ? 'label' : 'p'}
			for={target}
			class="block text-[15px] font-medium"
		>
			{label}
		</svelte:element>
		{#if hint}
			<p class="mt-1 text-sm leading-6 text-muted-foreground">
				{#if typeof hint === 'string'}{hint}{:else}{@render hint()}{/if}
			</p>
		{/if}
	</div>
	{#if children}
		<div class={cn('shrink-0', wide && 'w-full sm:w-80')}>{@render children()}</div>
	{/if}
</div>
