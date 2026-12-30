<script lang="ts">
	import { onDestroy, onMount } from 'svelte';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import RoadEditor from '#lib/components/roadmap/RoadEditor.svelte';
	import RoadStarts from '#lib/components/roadmap/RoadStarts.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { draftOf, type DraftStop } from '#lib/road-draft.js';
	import { ROAD_STARTS } from '#lib/road-starts.js';
	import { forgetTried, triedRoad, triedStops, type TriedRoad } from '#lib/tried-road.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const start = $derived(page.url.searchParams.get('start') ?? '');
	const from = $derived(ROAD_STARTS[start]);
	const project = $derived(data.projects.find((p) => p.id === data.projectId));

	const sample =
		'The basics\n  - Read the introduction\n  - https://…\nPractise\n  - Ten small exercises';
	let text = $state('');
	let pasted = $state<DraftStop[]>([]);
	const found = $derived(draftOf(text));
	// drawn on the front page, before there was an account
	let tried = $state<TriedRoad | null>();
	onMount(() => (tried = triedRoad()));
	onDestroy(() => start === 'mine' && forgetTried());

	const things = $derived(found.reduce((n, s) => n + s.parts.length, 0));
</script>

{#if start === 'paste' && !pasted.length}
	<PageHeader
		title="Paste your list"
		tabTitle="New roadmap"
		description="The top lines become stops, and what’s indented under them goes inside. You can change all of it afterwards."
	/>
	<div class="grid max-w-3xl gap-4">
		<Textarea
			bind:value={text}
			autofocus
			class="max-h-[55dvh] min-h-64 leading-6"
			aria-label="Your list"
			placeholder={sample}
		/>
		<div class="flex items-center gap-3">
			<Button disabled={!found.length} onclick={() => (pasted = found)}>Draw the road</Button>
			<Button variant="outline" href={resolve('/(app)/roadmap/new')}>Cancel</Button>
			{#if found.length}
				<span class="text-sm text-muted-foreground" role="status">
					{found.length}
					{found.length === 1 ? 'stop' : 'stops'}{things ? `, ${things} in them` : ''}
				</span>
			{/if}
		</div>
	</div>
{:else if start === 'mine' && tried !== null}
	{#if tried}
		<RoadEditor
			today={data.today}
			start={triedStops(tried)}
			called={tried.goal}
			waiting={data.waiting}
			error={form?.roadError}
		/>
	{/if}
{:else if start && start !== 'mine'}
	{#key start}
		<RoadEditor
			today={data.today}
			start={start === 'paste' ? pasted : from?.stops()}
			example={from?.example}
			about={from?.category}
			{project}
			waiting={data.waiting}
			error={form?.roadError}
		/>
	{/key}
{:else}
	<RoadStarts projectId={data.projectId} />
{/if}
