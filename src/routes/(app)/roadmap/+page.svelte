<script lang="ts">
	import { resolve } from '$app/paths';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import Field from '#lib/components/app/Field.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import Picker from '#lib/components/app/Picker.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import Milestone from '@lucide/svelte/icons/milestone';
	import RoadLine from '#lib/components/roadmap/RoadLine.svelte';
	import RoadView from '#lib/components/roadmap/RoadView.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { terms } from '#lib/terms.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const path = resolve('/(app)/roadmap');
	const lines = $derived([
		...data.roads.map((r) => ({ id: r.id, title: r.title, stops: r.stops })),
		...(data.loose.length ? [{ id: 'none', title: 'Not in a project', stops: data.loose }] : [])
	]);
	const shownId = $derived(data.shown?.id ?? (data.isLoose ? 'none' : ''));
	let target = $state('new');
</script>

<PageHeader title={terms.roadmap.label} description={terms.roadmap.hint}>
	{#snippet actions()}
		{#if data.shown}
			<Button variant="outline" href={resolve('/(app)/projects/[slug]', { slug: data.shown.slug })}>
				Open the project <ArrowRight />
			</Button>
		{/if}
	{/snippet}
</PageHeader>

{#if lines.length}
	{#if lines.length > 1}
		<nav class="mb-14 grid gap-1" aria-label="Roads">
			{#each lines as l (l.id)}
				<RoadLine
					title={l.title}
					stops={l.stops}
					href="{path}?project={l.id}"
					active={l.id === shownId}
				/>
			{/each}
		</nav>
	{/if}

	{#if data.isLoose}
		<!-- a plan without a goal: offer it one -->
		<Form action="?/gather" class="mb-12 rounded-2xl border border-dashed p-6">
			<h2 class="font-semibold">These to-dos don't lead anywhere yet</h2>
			<p class="mt-1 text-sm leading-6 text-muted-foreground">
				Put them in a project and they become the road to it. Open questions go along.
			</p>
			<div class="mt-5 flex flex-wrap items-end gap-4">
				<div class="grid w-full gap-1.5 sm:w-60">
					<span class="text-sm font-medium">Project</span>
					<Picker
						name="target"
						label="Project"
						bind:value={target}
						options={[
							{ value: 'new', label: 'A new project' },
							...data.projects.map((p) => ({ value: p.id, label: p.title }))
						]}
					/>
				</div>
				{#if target === 'new'}
					<Field label="Name" class="w-full sm:w-72">
						<Input name="title" required maxlength={120} autocomplete="off" />
					</Field>
				{/if}
				{#if data.stickyNotes.length}
					<label class="flex h-9 items-center gap-2.5 text-sm">
						<Checkbox name="notes" value="1" /> My {data.stickyNotes.length} sticky notes too
					</label>
				{/if}
				<SubmitButton>Put them there</SubmitButton>
			</div>
			{#if form?.gatherError}
				<p class="mt-3 text-sm text-destructive" role="alert">{form.gatherError}</p>
			{/if}
		</Form>
	{/if}

	{#key shownId}
		<RoadView
			items={data.items}
			questions={data.questions}
			goal={data.shown?.title ?? 'Where to?'}
			today={data.today}
			projectId={data.shown?.id ?? null}
		/>
	{/key}
{:else}
	<EmptyState
		icon={Milestone}
		title="No road yet"
		description="Plan something with ChatGPT, Claude or Gemini, paste the chat, and it becomes a road you can walk."
	>
		<Button class="mt-4" href={resolve('/(app)/conversations')}>Paste a conversation</Button>
	</EmptyState>
{/if}
