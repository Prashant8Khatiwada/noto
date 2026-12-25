<script lang="ts">
	import { resolve } from '$app/paths';
	import Milestone from '@lucide/svelte/icons/milestone';
	import Plus from '@lucide/svelte/icons/plus';
	import { page } from '$app/state';
	import { categoriesIn, categoryLabel, readCategory } from '#lib/categories.js';
	import FilterWord from '#lib/components/app/FilterWord.svelte';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import RoadRow from '#lib/components/roadmap/RoadRow.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import { stageStop } from '#lib/components/roadmap/stops.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { terms } from '#lib/terms.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const explore = resolve('/(app)/discover');
	const list = resolve('/(app)/roadmap');
	const about = $derived(readCategory(page.url.searchParams.get('about')));
	const used = $derived(categoriesIn(data.roads));
	const roads = $derived(data.roads.filter((r) => !about || r.category === about));
	const create = resolve('/(app)/roadmap/new');
</script>

{#if data.roads.length || data.along.length}
	<PageHeader title={terms.roadmap.label}>
		{#snippet sentence()}
			{#if used.length || about}
				Your roads to
				<FilterWord
					label="About"
					options={[
						{ label: 'Everything', word: 'everything', href: list, active: !about },
						...used.map((c) => ({
							label: c.label,
							word: c.word,
							href: `${list}?about=${c.id}`,
							active: about === c.id,
							count: c.count
						}))
					]}
				/>: how far you are and what comes next.
			{:else}
				The way to something, in stages: how far you are and what comes next.
			{/if}
		{/snippet}
		{#snippet actions()}
			<Button variant="outline" href={create}><Plus /> New roadmap</Button>
		{/snippet}
	</PageHeader>
	{#if roads.length}
		<ul class="divide-y border-t">
			{#each roads as road (road.id)}
				{@const next = road.stages.find((s) => !s.done)}
				<RoadRow
					href={resolve('/(app)/roadmap/[id]', { id: road.id })}
					action={next ? 'Continue' : 'Look at it'}
					edit={resolve('/(app)/roadmap/[id]/edit', { id: road.id })}
					title={road.title}
					hint={next ? `Next: ${next.title}` : 'All done'}
					meta="{road.category ? `${categoryLabel(road.category)} · ` : ''}{road.stages.filter(
						(s) => s.done
					).length} of {road.stages.length} stops done{road.thread.status === 'PAUSED'
						? ' · Paused'
						: ''}"
					stops={road.stages.map(stageStop)}
				/>
			{/each}
		</ul>
	{:else if about}
		<p class="py-10 text-center text-sm text-muted-foreground">No roadmap is about that.</p>
	{/if}
	{#if data.along.length && !about}
		<Section title="Walking along" class={data.roads.length ? 'mt-14' : undefined}>
			<ul class="divide-y border-t">
				{#each data.along as road (road.id)}
					{@const next = road.stages.find((s) => !s.done)}
					<RoadRow
						href={resolve('/(app)/roadmap/walk/[id]', { id: road.id })}
						action={next ? 'Continue' : 'Look at it'}
						title={road.title}
						hint={next ? `Next: ${next.title}` : 'All done'}
						meta="{road.stages.filter((s) => s.done).length} of {road.stages
							.length} stops done · with {road.by}{road.others > 1
							? ` and ${road.others - 1} more`
							: ''}"
						stops={road.stages.map(stageStop)}
					/>
				{/each}
			</ul>
		</Section>
	{/if}
{:else}
	<PageHeader title={terms.roadmap.label} description={terms.roadmap.hint} />
	<EmptyState
		icon={Milestone}
		title="No roadmap yet"
		description="Draw one for anything you want to learn, make or do. It becomes a project you can tick off."
	>
		<div class="mt-4 flex flex-wrap justify-center gap-2">
			<Button href={create}>Make a roadmap</Button>
			<Button variant="outline" href={explore}>See what others walked</Button>
		</div>
	</EmptyState>
{/if}
