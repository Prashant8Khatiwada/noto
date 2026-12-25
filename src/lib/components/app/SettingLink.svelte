<script lang="ts">
	// A line in the list of settings: what it is, how it's set now, and the way there. With a
	// control of its own the line stays put and the control changes it on the spot.
	import type { Snippet } from 'svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { cn } from '#lib/utils.js';

	type Props = {
		label: string;
		/** how it's set now */
		now: string;
		/** it's on, or in use: said in ink instead of grey */
		on?: boolean;
		href?: string;
		control?: Snippet;
	};
	let { label, now, on = false, href, control }: Props = $props();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- callers pass resolved paths -->
<li
	class="group relative grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-x-6 gap-y-0.5 py-3.5 sm:grid-cols-[15rem_minmax(0,1fr)_auto]"
>
	{#if href}
		<a
			{href}
			class="rounded-sm text-[15px] leading-6 font-medium transition-colors outline-none group-hover:text-primary after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
		>
			{label}
		</a>
	{:else}
		<span class="text-[15px] leading-6 font-medium">{label}</span>
	{/if}
	<span
		class={cn(
			'truncate text-[15px] leading-6 text-muted-foreground max-sm:row-start-2 max-sm:text-sm',
			on && 'sm:text-foreground'
		)}
	>
		{now}
	</span>
	<span class="max-sm:row-span-2">
		{#if control}
			{@render control()}
		{:else}
			<ChevronRight
				class="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary"
			/>
		{/if}
	</span>
</li>
<!-- eslint-enable svelte/no-navigation-without-resolve -->
