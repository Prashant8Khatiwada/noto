<script lang="ts">
	// A whole road on one line: a dot for every stop, filled as far as you've come.
	import { stopName, type Stop } from '#lib/roadmap.js';
	import { cn } from '#lib/utils.js';

	let {
		title,
		stops,
		href,
		active = false
	}: { title: string; stops: Stop[]; href: string; active?: boolean } = $props();
	const done = $derived(stops.filter((s) => s.done).length);
	const next = $derived(stops.find((s) => !s.done));
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- callers pass resolved paths -->
<a
	{href}
	data-sveltekit-noscroll
	aria-current={active ? 'true' : undefined}
	class={cn(
		'grid items-center gap-x-8 gap-y-3 rounded-xl px-4 py-4 transition-colors sm:grid-cols-[15rem_minmax(0,1fr)_auto]',
		active ? 'bg-card ring-1 ring-border' : 'opacity-70 hover:bg-card/60 hover:opacity-100'
	)}
>
	<span class="min-w-0">
		<span class="block truncate text-[15px] font-medium">{title}</span>
		<span class="mt-0.5 block truncate text-xs text-muted-foreground">
			{next ? `Next: ${stopName(next.body).title}` : 'All done'}
		</span>
	</span>
	<span class="relative flex h-3 items-center justify-between" aria-hidden="true">
		<span class="absolute inset-x-0 h-0.5 rounded-full bg-secondary"></span>
		<span
			class="absolute left-0 h-0.5 rounded-full bg-primary"
			style:width="{stops.length > 1
				? (Math.min(done, stops.length - 1) / (stops.length - 1)) * 100
				: 0}%"
		></span>
		{#each stops as s (s.id)}
			<span
				class={cn(
					'relative rounded-full',
					s.done
						? 'size-2 bg-primary'
						: s === next
							? 'size-3 border-2 border-primary bg-background'
							: 'size-1.5 bg-muted-foreground/50'
				)}
			></span>
		{/each}
	</span>
	<span class="text-sm text-muted-foreground tabular-nums">{done} of {stops.length}</span>
</a>
