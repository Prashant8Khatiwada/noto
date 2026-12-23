<script lang="ts">
	import { resolve } from '$app/paths';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Milestone from '@lucide/svelte/icons/milestone';
	import Plus from '@lucide/svelte/icons/plus';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import FilterWord from '#lib/components/app/FilterWord.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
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
				<span>{options.length} roadmaps</span>
			{/if}
		{/snippet}
		{#snippet actions()}
			<Button variant="outline" href={edit}><Plus /> New roadmap</Button>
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
{:else}
	<PageHeader title={terms.roadmap.label} description={terms.roadmap.hint} />
	<EmptyState
		icon={Milestone}
		title="No roadmap yet"
		description="Pick the to-dos that lead somewhere and put them in order. Or paste the chat where you planned it."
	>
		<div class="mt-4 flex flex-wrap justify-center gap-2">
			<Button href={edit}>Make a roadmap</Button>
			<Button variant="outline" href={resolve('/(app)/conversations')}>From a conversation</Button>
		</div>
	</EmptyState>
{/if}
