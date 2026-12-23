<script lang="ts">
	import { cn } from '#lib/utils.js';

	// Views of one thing (a project's timeline, open loops…): plain words on a line.
	// For narrowing a list, use FilterMenu instead.
	type Tab = { label: string; href: string; active: boolean; count?: number };
	let { tabs, label }: { tabs: Tab[]; label: string } = $props();
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- callers pass resolved paths -->
<nav
	class="flex [scrollbar-width:none] gap-6 overflow-x-auto overflow-y-hidden border-b sm:gap-8"
	aria-label={label}
	data-sveltekit-noscroll
>
	{#each tabs as t (t.href)}
		<a
			href={t.href}
			aria-current={t.active ? 'page' : undefined}
			class={cn(
				'flex shrink-0 items-baseline gap-2 border-b-2 pb-3 text-[15px] whitespace-nowrap transition-colors',
				t.active
					? 'border-primary font-medium text-foreground'
					: 'border-transparent text-muted-foreground hover:text-foreground'
			)}
		>
			{t.label}
			{#if t.count}
				<span class="text-xs font-normal text-muted-foreground tabular-nums max-sm:hidden">
					{t.count}
				</span>
			{/if}
		</a>
	{/each}
</nav>
