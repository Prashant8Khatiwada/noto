<script lang="ts">
	import { resolve } from '$app/paths';
	import Compass from '@lucide/svelte/icons/compass';
	import Milestone from '@lucide/svelte/icons/milestone';
	import Plus from '@lucide/svelte/icons/plus';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import RoadRow from '#lib/components/roadmap/RoadRow.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import { stageStop } from '#lib/components/roadmap/stops.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { terms } from '#lib/terms.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const explore = resolve('/(app)/roadmap/explore');
	const create = resolve('/(app)/roadmap/new');
</script>

{#if data.roads.length || data.along.length}
	<PageHeader
		title={terms.roadmap.label}
		description="The way to something, in stages: how far you are and what comes next."
	>
		{#snippet actions()}
			<Button variant="ghost" href={explore}><Compass /> Explore</Button>
			<Button variant="outline" href={create}><Plus /> New roadmap</Button>
		{/snippet}
	</PageHeader>
	{#if data.roads.length}
		<ul class="divide-y border-t">
			{#each data.roads as road (road.id)}
				{@const next = road.stages.find((s) => !s.done)}
				<RoadRow
					href={resolve('/(app)/roadmap/[id]', { id: road.id })}
					action={next ? 'Continue' : 'Look at it'}
					edit={resolve('/(app)/roadmap/[id]/edit', { id: road.id })}
					title={road.title}
					hint={next ? `Next: ${next.title}` : 'All done'}
					meta="{road.stages.filter((s) => s.done).length} of {road.stages.length} stops done{road
						.thread.status === 'PAUSED'
						? ' · Paused'
						: ''}"
					stops={road.stages.map(stageStop)}
				/>
			{/each}
		</ul>
	{/if}
	{#if data.along.length}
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
