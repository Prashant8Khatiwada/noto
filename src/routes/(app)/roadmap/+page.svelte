<script lang="ts">
	import { resolve } from '$app/paths';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Globe from '@lucide/svelte/icons/globe';
	import Milestone from '@lucide/svelte/icons/milestone';
	import Plus from '@lucide/svelte/icons/plus';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import FilterWord from '#lib/components/app/FilterWord.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import RoadLine from '#lib/components/roadmap/RoadLine.svelte';
	import RoadView from '#lib/components/roadmap/RoadView.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { stopName } from '#lib/roadmap.js';
	import { terms } from '#lib/terms.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const path = resolve('/(app)/roadmap');
	const edit = resolve('/(app)/roadmap/edit');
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
			{#if options.length > 1}
				<span aria-hidden="true">·</span>
				<a href={path} class="underline-offset-4 hover:text-foreground hover:underline">
					All {options.length} roadmaps
				</a>
			{/if}
		{/snippet}
		{#snippet actions()}
			<Button variant="ghost" href={edit}><Plus /> New roadmap</Button>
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
{:else if options.length}
	<PageHeader
		title={terms.roadmap.label}
		description="Each road is one project: its main to-dos in order, how far you are, and what comes next."
	>
		{#snippet actions()}
			<Button variant="outline" href={edit}><Plus /> New roadmap</Button>
		{/snippet}
	</PageHeader>
	<ul class="mx-auto grid max-w-5xl divide-y">
		{#each data.roads as road, i (road.id)}
			<li>
				<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved in options -->
				<a
					href={options[i].href}
					class="group grid items-center gap-x-12 gap-y-4 rounded-xl px-4 py-7 transition-colors outline-none hover:bg-card focus-visible:ring-3 focus-visible:ring-ring/50 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]"
				>
					<span class="min-w-0">
						<span class="block text-lg leading-7 font-semibold text-pretty">{road.title}</span>
						<span class="mt-1 block truncate text-muted-foreground">{options[i].hint}</span>
						<span class="mt-1 block text-sm text-muted-foreground">
							{options[i].count} stops done{road.status === 'PAUSED' ? ' · Paused' : ''}
						</span>
					</span>
					<RoadLine stops={road.stops} />
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</li>
		{/each}
	</ul>
{:else}
	<PageHeader title={terms.roadmap.label} description={terms.roadmap.hint} />
	<EmptyState
		icon={Milestone}
		title="No roadmap yet"
		description="It adds nothing new to keep up: pick to-dos from a project and put them in order. Tick one off anywhere and the road moves on."
	>
		<div class="mt-4 flex flex-wrap justify-center gap-2">
			<Button href={edit}>Make a roadmap</Button>
			<Button variant="outline" href={resolve('/(app)/import')}>From an AI chat</Button>
		</div>
	</EmptyState>
{/if}
