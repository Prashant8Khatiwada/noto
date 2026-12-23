<script lang="ts">
	import { cn } from '#lib/utils.js';

	// One look for every filter: a row of links, the current one raised.
	type Option = { label: string; href: string; active: boolean; count?: number };
	let {
		options,
		label,
		noscroll = false
	}: {
		options: Option[];
		label: string;
		/** stay where you are on the page (tabs inside a page) */
		noscroll?: boolean;
	} = $props();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- callers pass resolved paths -->
<nav
	class="inline-flex max-w-full overflow-x-auto rounded-lg bg-muted p-1 text-sm"
	aria-label={label}
	data-sveltekit-noscroll={noscroll || undefined}
>
	{#each options as o (o.href)}
		<a
			href={o.href}
			aria-current={o.active ? 'page' : undefined}
			class={cn(
				'flex shrink-0 items-center gap-1.5 rounded-md px-3 py-1 font-medium whitespace-nowrap transition',
				o.active
					? 'bg-background text-foreground shadow-sm'
					: 'text-muted-foreground hover:text-foreground'
			)}
		>
			{o.label}
			{#if o.count !== undefined}
				<!-- four or more don't fit a phone with their counts -->
				<span
					class={cn(
						'text-xs font-normal text-muted-foreground tabular-nums',
						options.length > 3 && 'max-sm:hidden'
					)}
				>
					{o.count}
				</span>
			{/if}
		</a>
	{/each}
</nav>
