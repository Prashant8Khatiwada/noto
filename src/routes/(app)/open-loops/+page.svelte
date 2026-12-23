<script lang="ts">
	import { resolve } from '$app/paths';
	import CircleDashed from '@lucide/svelte/icons/circle-dashed';
	import List from '#lib/components/app/List.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import FilterMenu from '#lib/components/app/FilterMenu.svelte';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import ItemRow from '#lib/components/items/ItemRow.svelte';
	import { terms } from '#lib/terms.js';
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

<div class="mb-6 -ml-3.5 flex flex-wrap items-center gap-2">
	<FilterMenu
		label="Show"
		options={views.map((v) => ({
			label: v.label,
			count: data.counts[v.value],
			active: data.filters.show === v.value,
			href: `${resolve('/(app)/open-loops')}?show=${v.value}&type=${data.filters.type}`
		}))}
	/>
	<FilterMenu
		label="Type"
		options={types.map((t) => ({
			label: t.label,
			active: data.filters.type === t.value,
			href: `${resolve('/(app)/open-loops')}?show=${data.filters.show}&type=${t.value}`
		}))}
	/>
</div>

{#if data.groups}
	<div class="grid gap-10">
		{#each sections as s (s.key)}
			<Section title={s.title} count={s.items.length}>
				<List>
					{#each s.items as item (item.id)}<ItemRow {item} today={data.today} />{/each}
				</List>
			</Section>
		{:else}
			<EmptyState
				icon={CircleDashed}
				title="Nothing open"
				description="On Today or in a project, type “[] something to do” or “? something to find out”."
			/>
		{/each}
	</div>
{:else if data.closed.length}
	<List>
		{#each data.closed as item (item.id)}<ItemRow {item} today={data.today} />{/each}
	</List>
{:else}
	<EmptyState
		icon={CircleDashed}
		title={data.filters.show === 'DONE' ? 'Nothing done yet' : 'Nothing dropped'}
	/>
{/if}
