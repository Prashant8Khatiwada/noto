<script lang="ts">
	import type { Snippet } from 'svelte';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';

	type Crumb = { label: string; href: string };
	type Props = {
		title: string;
		/** Browser tab title, if different from the heading */
		tabTitle?: string;
		/** Parent pages, already resolved, e.g. [{ label: 'Projects', href: resolve('/(app)/projects') }] */
		crumbs?: Crumb[];
		/** At most one short sentence, for top-level pages */
		description?: string;
		/** Small facts, separated by · */
		meta?: Snippet;
		/** Buttons on the right; at most one primary */
		actions?: Snippet;
	};
	let { title, tabTitle, crumbs = [], description, meta, actions }: Props = $props();
</script>

<svelte:head><title>{tabTitle ?? title} · Noto</title></svelte:head>

<header class="mb-8">
	{#if crumbs.length}
		<nav aria-label="Breadcrumb" class="mb-2">
			<ol class="flex flex-wrap items-center gap-1 text-sm text-muted-foreground">
				{#each crumbs as c (c.href)}
					<li class="flex items-center gap-1">
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- callers pass resolved paths -->
						<a href={c.href} class="rounded-sm transition-colors hover:text-foreground">
							{c.label}
						</a>
						<ChevronRight class="size-3.5 opacity-60" aria-hidden="true" />
					</li>
				{/each}
			</ol>
		</nav>
	{/if}
	<div class="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
		<div class="max-w-2xl min-w-0">
			<h1 class="text-2xl font-semibold tracking-tight text-balance">{title}</h1>
			{#if description}<p class="mt-1.5 text-sm text-muted-foreground">{description}</p>{/if}
			{#if meta}
				<div
					class="mt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-muted-foreground"
				>
					{@render meta()}
				</div>
			{/if}
		</div>
		{#if actions}<div class="flex shrink-0 items-center gap-2">{@render actions()}</div>{/if}
	</div>
</header>
