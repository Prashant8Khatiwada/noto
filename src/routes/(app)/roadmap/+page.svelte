<script lang="ts">
	import { resolve } from '$app/paths';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Globe from '@lucide/svelte/icons/globe';
	import Milestone from '@lucide/svelte/icons/milestone';
	import Plus from '@lucide/svelte/icons/plus';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import FilterWord from '#lib/components/app/FilterWord.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import RoadRow from '#lib/components/roadmap/RoadRow.svelte';
	import RoadView from '#lib/components/roadmap/RoadView.svelte';
	import { stageStop } from '#lib/components/roadmap/stops.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { stopName } from '#lib/roadmap.js';
	import { terms } from '#lib/terms.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const path = resolve('/(app)/roadmap');
	const create = resolve('/(app)/roadmap/new');
	const options = $derived(
		data.roads.map((r) => {
			const done = r.stops.filter((s) => s.done).length;
			const next = r.stops.find((s) => !s.done);
			return {
				label: r.title,
				href: `${path}?project=${r.id}`,
				active: r.id === data.shown?.id,
				hint: next ? `Next: ${stopName(next.body).title}` : 'All done',
				count: `${done} of ${r.stops.length}`
			};
		})
	);
	const current = $derived(options.find((o) => o.active));
</script>

{#if data.shown && current}
	<PageHeader title={terms.roadmap.label}>
		{#snippet heading()}
			<span class="font-normal text-muted-foreground">The way to</span>
			{#if options.length > 1}
				<FilterWord label="Roadmap" {options} quiet />
			{:else}
				{data.shown?.title}
			{/if}
		{/snippet}
		{#snippet meta()}
			<span>{current.count} stops done</span>
			{#if options.length + data.own.length > 1}
				<span aria-hidden="true">·</span>
				<a href={path} class="underline-offset-4 hover:text-foreground hover:underline">
					All {options.length + data.own.length} roadmaps
				</a>
			{/if}
		{/snippet}
		{#snippet actions()}
			<Button variant="ghost" href={create}><Plus /> New roadmap</Button>
			<Button
				variant="outline"
				href="{resolve('/(app)/roadmap/publish')}?project={data.shown?.id}"
				title="Make it an article others can read"
			>
				<Globe />
				{data.published ? 'Published' : 'Publish'}
			</Button>
			<Button
				variant="ghost"
				href={resolve('/(app)/projects/[slug]', { slug: data.shown?.slug ?? '' })}
			>
				Open project <ArrowRight />
			</Button>
		{/snippet}
	</PageHeader>
	{#key data.shown.id}
		<RoadView
			items={data.items}
			questions={data.questions}
			goal={data.shown.title}
			today={data.today}
			projectId={data.shown.id}
		/>
	{/key}
{:else if options.length || data.own.length}
	<PageHeader
		title={terms.roadmap.label}
		description="The way to something, in stages: how far you are and what comes next."
	>
		{#snippet actions()}
			<Button variant="outline" href={create}><Plus /> New roadmap</Button>
		{/snippet}
	</PageHeader>
	<ul class="divide-y border-t">
		{#each data.own as road (road.id)}
			{@const next = road.stages.find((s) => !s.done)}
			<RoadRow
				href={resolve('/(app)/roadmap/[id]', { id: road.id })}
				title={road.title}
				hint={next ? `Next: ${next.title}` : 'All done'}
				meta="{road.stages.filter((s) => s.done).length} of {road.stages
					.length} stops done{road.thread ? ` · In ${road.thread.title}` : ''}"
				stops={road.stages.map(stageStop)}
			/>
		{/each}
		{#each data.roads as road, i (road.id)}
			<RoadRow
				href={options[i].href}
				title={road.title}
				hint={options[i].hint}
				meta="{options[i].count} stops done · From its to-dos{road.status === 'PAUSED'
					? ' · Paused'
					: ''}"
				stops={road.stops}
			/>
		{/each}
	</ul>
{:else}
	<PageHeader title={terms.roadmap.label} description={terms.roadmap.hint} />
	<EmptyState
		icon={Milestone}
		title="No roadmap yet"
		description="Write one for anything you want to learn or do, or let a project’s to-dos make one."
	>
		<div class="mt-4 flex flex-wrap justify-center gap-2">
			<Button href={create}>Make a roadmap</Button>
			<Button variant="outline" href={resolve('/(app)/import')}>From an AI chat</Button>
		</div>
	</EmptyState>
{/if}
