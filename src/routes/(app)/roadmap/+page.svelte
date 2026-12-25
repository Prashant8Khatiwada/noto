<script lang="ts">
	import { resolve } from '$app/paths';
	import Plus from '@lucide/svelte/icons/plus';
	import { page } from '$app/state';
	import { categoriesIn, categoryLabel, readCategory } from '#lib/categories.js';
	import FilterWord from '#lib/components/app/FilterWord.svelte';
	import Message from '#lib/components/app/Message.svelte';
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
					publish={{
						href: `${resolve('/(app)/roadmap/publish')}?project=${road.threadId}`,
						done: data.published.includes(road.threadId)
					}}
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
		<Message kind="none" title="No roadmap is about that" />
	{/if}
	{#if data.along.length && !about}
		<Section title="Walking along" class={data.roads.length ? 'mt-14' : undefined}>
			<ul class="divide-y border-t">
				{#each data.along as road (road.id)}
					{@const next = road.stages.find((s) => !s.done)}
					<RoadRow
						href={resolve('/(app)/roadmap/walk/[id]', { id: road.id })}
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
	<Message
		title="No roadmap yet"
		description="Draw one for anything you want to learn, make or do. It becomes a project you can tick off."
	>
		<Button href={create}>Make a roadmap</Button>
		<Button variant="ghost" href={explore}>See what others walked</Button>
	</Message>
{/if}
