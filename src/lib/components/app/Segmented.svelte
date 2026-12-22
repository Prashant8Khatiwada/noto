<script lang="ts">
	import { cn } from '#lib/utils.js';

	// One look for every filter: a row of links, the current one raised.
	type Option = { label: string; href: string; active: boolean; count?: number };
	let { options, label }: { options: Option[]; label: string } = $props();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- callers pass resolved paths -->
<nav
	class="inline-flex max-w-full overflow-x-auto rounded-lg bg-muted p-1 text-sm"
	aria-label={label}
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
				<span class="text-xs font-normal text-muted-foreground tabular-nums">{o.count}</span>
			{/if}
		</a>
	{/each}
</nav>
