<script lang="ts">
	import { resolve } from '$app/paths';
	import CircleDashed from '@lucide/svelte/icons/circle-dashed';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import ItemRow from '#lib/components/items/ItemRow.svelte';
	import { terms } from '#lib/terms.js';
	import { cn } from '#lib/utils.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const views = [
		{ value: 'OPEN', label: 'Open' },
		{ value: 'DONE', label: 'Done' },
		{ value: 'DROPPED', label: 'Dropped' }
	] as const;
	const types = [
		{ value: 'ALL', label: 'All' },
		{ value: 'TODO', label: 'To-dos' },
		{ value: 'LOOP', label: 'Questions' }
	] as const;

	const sections = $derived(
		data.groups
			? [
					{
						key: 'earlier',
						title: 'From earlier days',
						hint: 'Not done on the day they were for. They stay here until you close or move them.',
						items: data.groups.earlier
					},
					{ key: 'today', title: 'Today', hint: '', items: data.groups.today },
					{ key: 'later', title: 'Coming up', hint: '', items: data.groups.later },
					{
						key: 'someday',
						title: 'Someday',
						hint: 'No day set. They never pile up on Today.',
						items: data.groups.someday
					}
				].filter((s) => s.items.length > 0)
			: []
	);
</script>

<PageHeader title={terms.loops.label} description={terms.loops.hint} />

<div class="flex flex-wrap items-center justify-between gap-3">
	<nav class="flex rounded-lg bg-muted p-1 text-sm" aria-label="Status">
		{#each views as v (v.value)}
			{@const active = data.filters.show === v.value}
			<a
				href="{resolve('/(app)/open-loops')}?show={v.value}&type={data.filters.type}"
				aria-current={active ? 'page' : undefined}
				class={cn(
					'flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition',
					active
						? 'bg-background text-foreground shadow-sm'
						: 'text-muted-foreground hover:text-foreground'
				)}
			>
				{v.label}
				<span class="text-xs text-muted-foreground tabular-nums">{data.counts[v.value]}</span>
			</a>
		{/each}
	</nav>
	<nav class="flex flex-wrap gap-1" aria-label="Type">
		{#each types as t (t.value)}
			{@const active = data.filters.type === t.value}
			<a
				href="{resolve('/(app)/open-loops')}?show={data.filters.show}&type={t.value}"
				aria-current={active ? 'page' : undefined}
				class={cn(
					'rounded-full px-2.5 py-1 text-xs font-medium transition',
					active ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'
				)}
			>
				{t.label}
			</a>
		{/each}
	</nav>
</div>

{#if data.groups}
	{#each sections as s (s.key)}
		<section class="mt-6">
			<h2 class="text-sm font-semibold">
				{s.title} <span class="font-normal text-muted-foreground">{s.items.length}</span>
			</h2>
			{#if s.hint}<p class="text-xs text-muted-foreground">{s.hint}</p>{/if}
			<ul class="mt-2 grid gap-2">
				{#each s.items as item (item.id)}<ItemRow {item} today={data.today} />{/each}
			</ul>
		</section>
	{:else}
		<div class="mt-6">
			<EmptyState
				icon={CircleDashed}
				title="Nothing open"
				description="On Today or in a project, type “[] something to do” or “? something to find out”."
			/>
		</div>
	{/each}
{:else}
	<ul class="mt-6 grid gap-2">
		{#each data.closed as item (item.id)}
			<ItemRow {item} today={data.today} />
		{:else}
			<li>
				<EmptyState
					icon={CircleDashed}
					title={data.filters.show === 'DONE' ? 'Nothing done yet' : 'Nothing dropped'}
				/>
			</li>
		{/each}
	</ul>
{/if}
