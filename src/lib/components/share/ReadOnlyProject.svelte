<script lang="ts">
	// A project as people it's shared with see it: everything readable, nothing to change.
	import type { Snippet } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import LoopsIcon from '#lib/components/app/icons/LoopsIcon.svelte';
	import CornerDownRight from '@lucide/svelte/icons/corner-down-right';
	import DecisionIcon from '#lib/components/app/icons/DecisionIcon.svelte';
	import X from '@lucide/svelte/icons/x';
	import List from '#lib/components/app/List.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import LongText from '#lib/components/reader/LongText.svelte';
	import Markdown from '#lib/components/items/Markdown.svelte';
	import type { ItemRowData } from '#lib/server/repositories/items.js';
	import { cn } from '#lib/utils.js';
	import { formatDay, timeAgo } from '#lib/utils/time.js';

	type Props = {
		project: {
			title: string;
			description: string | null;
			nextStep: string | null;
			lastActivityAt: Date;
			ownerName: string;
		};
		items: ItemRowData[];
		decisions: {
			id: string;
			title: string;
			decision: string;
			reasoning: string;
			decidedAt: Date;
		}[];
		filesBase?: string;
		/** extra column content, e.g. comments */
		aside?: Snippet;
	};
	let { project, items, decisions, filesBase = '/files/', aside }: Props = $props();

	const open = $derived(items.filter((i) => i.status === 'OPEN'));
	const rest = $derived(items.filter((i) => i.status !== 'OPEN'));
</script>

{#snippet line(item: ItemRowData)}
	<li class="flex gap-3 px-4 py-3">
		<span class="mt-1 grid size-4 shrink-0 place-items-center" aria-hidden="true">
			{#if item.type === 'TODO'}
				<span
					class={cn(
						'grid size-4 place-items-center rounded-full border',
						item.status === 'DONE' && 'border-success bg-success text-white',
						item.status === 'DROPPED' && 'border-muted-foreground/40 text-muted-foreground'
					)}
				>
					{#if item.status === 'DONE'}<Check class="size-3" />{:else if item.status === 'DROPPED'}<X
							class="size-3"
						/>{/if}
				</span>
			{:else if item.type === 'LOOP'}
				<LoopsIcon class={cn('size-4', item.status === 'OPEN' ? 'text-warning' : 'text-success')} />
			{:else}
				<span class="size-1.5 rounded-full bg-muted-foreground/50"></span>
			{/if}
		</span>
		<div class="min-w-0 flex-1">
			<LongText
				text={item.body}
				{filesBase}
				plainTags
				class={cn(
					'text-[15px] leading-6',
					item.status === 'DONE' &&
						'text-muted-foreground line-through decoration-muted-foreground/50'
				)}
			/>
			{#if item.resolution}
				<p class="mt-1 text-sm text-success">Answer: {item.resolution}</p>
			{/if}
			{#if item.children.length}
				<ul class="mt-2 grid gap-1.5 border-l pl-3">
					{#each item.children as c (c.id)}
						<li class="text-sm">
							{#if c.type === 'TODO'}
								<span class={c.status === 'DONE' ? 'text-muted-foreground line-through' : ''}>
									{c.status === 'DONE' ? '☑' : '☐'}
									{c.body}
								</span>
							{:else}
								<Markdown text={c.body} {filesBase} plainTags class="leading-6" />
							{/if}
						</li>
					{/each}
				</ul>
			{/if}
			<p class="mt-0.5 text-xs text-muted-foreground">
				{item.day ? formatDay(item.day) : 'Someday'}
			</p>
		</div>
	</li>
{/snippet}

<header class="mb-8">
	<p class="text-sm text-muted-foreground">Shared by {project.ownerName} · read only</p>
	<h1 class="mt-1 text-2xl font-semibold tracking-tight">{project.title}</h1>
	{#if project.description}<p class="mt-1 text-muted-foreground">{project.description}</p>{/if}
	<p class="mt-2 text-sm text-muted-foreground">Active {timeAgo(project.lastActivityAt)}</p>
</header>

{#if project.nextStep}
	<div
		class="mb-10 flex items-center gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm"
	>
		<CornerDownRight class="size-4 shrink-0 text-primary" />
		<span class="font-semibold text-primary">Next step</span>
		<span>{project.nextStep}</span>
	</div>
{/if}

<div class="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]" data-reading>
	<div class="grid content-start gap-10">
		{#if open.length}
			<Section title="Open" count={open.length}>
				<List>
					{#each open as item (item.id)}{@render line(item)}{/each}
				</List>
			</Section>
		{/if}
		<Section title="Everything else" count={rest.length}>
			{#if rest.length}
				<List>
					{#each rest as item (item.id)}{@render line(item)}{/each}
				</List>
			{:else}
				<p class="text-sm text-muted-foreground">Nothing here yet.</p>
			{/if}
		</Section>
	</div>
	<aside class="grid content-start gap-10">
		{#if decisions.length}
			<Section title="Decisions" count={decisions.length}>
				<List>
					{#each decisions as d (d.id)}
						<li class="flex gap-3 px-4 py-3 text-sm">
							<DecisionIcon class="mt-0.5 size-4 shrink-0 text-success" />
							<span class="min-w-0">
								<span class="block font-medium">{d.title}</span>
								<span class="line-clamp-3 text-muted-foreground">Why: {d.reasoning}</span>
								<span class="mt-1 block text-xs text-muted-foreground">
									{d.decidedAt.toLocaleDateString()}
								</span>
							</span>
						</li>
					{/each}
				</List>
			</Section>
		{/if}
		{@render aside?.()}
	</aside>
</div>
