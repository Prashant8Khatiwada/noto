<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ArrowDownUp from '@lucide/svelte/icons/arrow-down-up';
	import CircleDashed from '@lucide/svelte/icons/circle-dashed';
	import Scale from '@lucide/svelte/icons/scale';
	import Pencil from '@lucide/svelte/icons/pencil';
	import PenLine from '@lucide/svelte/icons/pen-line';
	import Share2 from '@lucide/svelte/icons/share-2';
	import { toast } from 'svelte-sonner';
	import ProjectMenu from '#lib/components/projects/ProjectMenu.svelte';
	import NextStep from '#lib/components/projects/NextStep.svelte';
	import AddRoad from '#lib/components/roadmap/AddRoad.svelte';
	import OwnRoad from '#lib/components/roadmap/OwnRoad.svelte';
	import OwnRoadMenu from '#lib/components/roadmap/OwnRoadMenu.svelte';
	import RoadView from '#lib/components/roadmap/RoadView.svelte';
	import { toStop } from '#lib/components/roadmap/stops.js';
	import { inOrder } from '#lib/roadmap.js';
	import ShareDialog from '#lib/components/share/ShareDialog.svelte';
	import Comments from '#lib/components/share/Comments.svelte';
	import Pin from '@lucide/svelte/icons/pin';
	import Archive from '@lucide/svelte/icons/archive';
	import ArchiveRestore from '@lucide/svelte/icons/archive-restore';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import FilterWord from '#lib/components/app/FilterWord.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import List from '#lib/components/app/List.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import Tabs from '#lib/components/app/Tabs.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import CaptureBar from '#lib/components/items/CaptureBar.svelte';
	import DecisionDialog from '#lib/components/items/DecisionDialog.svelte';
	import ItemRow from '#lib/components/items/ItemRow.svelte';
	import Reference from '#lib/components/items/Reference.svelte';
	import Timeline from '#lib/components/items/Timeline.svelte';
	import ProjectAiTools from '#lib/components/ai/ProjectAiTools.svelte';
	import { isReference } from '#lib/reference.js';
	import { terms } from '#lib/terms.js';
	import { cn } from '#lib/utils.js';
	import { formatDay, isOverdue, timeAgo } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const project = $derived(data.thread);

	let editing = $state(false);
	let deciding = $state(false);
	let sharing = $state(false);
	$effect(() => {
		if (form && 'invited' in form) toast.success(`Shared with ${form.invited}`);
	});
	// a rename moves to the new address, which reuses this component: start closed
	afterNavigate(() => (editing = false));
	const editErrors = $derived(form && 'errors' in form ? form.errors : null);
	$effect(() => {
		if (editErrors) editing = true;
		else if (form && ('saved' in form || 'archived' in form)) editing = false;
	});

	// the first open stop on the roadmap, offered as the next step
	const nextStop = $derived(
		inOrder(data.road.map(toStop)).find((s) => !s.done)?.body ??
			data.ownRoads.flatMap((r) => r.stages).find((s) => !s.done)?.title ??
			null
	);

	const projectPath = $derived(resolve('/(app)/projects/[slug]', { slug: project.slug }));

	// the project's own to-dos in order, and the roadmaps shown in it: one at a time
	const asked = $derived(page.url.searchParams.get('road'));
	const ownRoad = $derived(
		data.ownRoads.find((r) => r.id === asked) ?? (data.road.length ? null : data.ownRoads[0])
	);
	const roadOptions = $derived([
		...(data.road.length
			? [{ label: 'This project’s to-dos', href: `${projectPath}?view=roadmap`, active: !ownRoad }]
			: []),
		...data.ownRoads.map((r) => ({
			label: r.title,
			href: `${projectPath}?view=roadmap&road=${r.id}`,
			active: r.id === ownRoad?.id,
			count: `${r.done} of ${r.total}`
		}))
	]);

	const empty = $derived(
		data.timeline.days.every((d) => d.entries.every((e) => e.kind === 'started'))
	);

	// one thing at a time, full width; next to the timeline, a short look at the rest
	const views = ['timeline', 'roadmap', 'loops', 'decisions', 'reference'] as const;
	const view = $derived(views.find((v) => v === page.url.searchParams.get('view')) ?? 'timeline');
	const references = $derived(data.reference.filter((n) => isReference(n.body)).length);
	const tabs = $derived([
		{ label: 'Timeline', href: projectPath, active: view === 'timeline' },
		// only when someone made one
		...(roadOptions.length || view === 'roadmap'
			? [
					{
						label: terms.roadmap.label,
						href: `${projectPath}?view=roadmap`,
						active: view === 'roadmap',
						count: roadOptions.length > 1 ? roadOptions.length : undefined
					}
				]
			: []),
		{
			label: terms.loops.label,
			href: `${projectPath}?view=loops`,
			active: view === 'loops',
			count: data.open.length
		},
		{
			label: terms.decisions.label,
			href: `${projectPath}?view=decisions`,
			active: view === 'decisions',
			count: data.decisions.length
		},
		{
			label: 'Reference',
			href: `${projectPath}?view=reference`,
			active: view === 'reference',
			count: references
		}
	]);
	const openGroups = $derived(
		[
			{ title: 'Questions', items: data.open.filter((i) => i.type === 'LOOP') },
			{ title: 'To-dos', items: data.open.filter((i) => i.type !== 'LOOP') }
		].filter((g) => g.items.length)
	);
	const PEEK = 3;
</script>

<PageHeader title={project.title} description={project.description ?? undefined}>
	{#snippet meta()}
		{#if project.pinned}
			<span class="inline-flex items-center gap-1.5">
				<Pin class="size-3.5 text-primary" /> Pinned
			</span>
			<span aria-hidden="true">·</span>
		{/if}
		<span>Active {timeAgo(project.lastActivityAt)}</span>
		{#if data.progress.total}
			<span aria-hidden="true">·</span>
			<span class="inline-flex items-center gap-2.5 tabular-nums">
				{data.progress.done} of {data.progress.total} done
				<span class="h-1 w-20 overflow-hidden rounded-full bg-muted" aria-hidden="true">
					<span
						class="block h-full rounded-full bg-primary"
						style:width="{(data.progress.done / data.progress.total) * 100}%"
					></span>
				</span>
			</span>
		{/if}
	{/snippet}
	{#snippet actions()}
		<Button variant="outline" onclick={() => (deciding = true)}>
			<Scale /> Record a decision
		</Button>
		<Button variant="ghost" onclick={() => (sharing = true)}>
			<Share2 /> Share
			{#if data.sharing.link || data.sharing.members.length}
				<span class="size-1.5 rounded-full bg-success" aria-label="(shared)"></span>
			{/if}
		</Button>
		<ProjectMenu
			{project}
			onedit={() => (editing = true)}
			onshare={() => (sharing = true)}
			class="text-muted-foreground"
		/>
	{/snippet}
</PageHeader>

{#if project.status === 'ARCHIVED'}
	<div
		class="mb-8 flex flex-wrap items-center gap-3 rounded-xl border border-dashed bg-muted/40 px-4 py-3 text-sm"
		role="status"
	>
		<Archive class="size-4 text-muted-foreground" />
		<span class="flex-1 text-muted-foreground">
			This project is archived. It's hidden from your lists, but everything in it is kept.
		</span>
		<Form action="?/archive" success="Project restored">
			<SubmitButton size="sm" variant="outline"><ArchiveRestore /> Restore</SubmitButton>
		</Form>
	</div>
{/if}

<div class="relative mb-10">
	<Tabs label="Project views" {tabs} />
	{#if view === 'timeline'}
		<div class="flex justify-end pt-3 sm:absolute sm:right-0 sm:bottom-2 sm:pt-0">
			<Button
				variant="ghost"
				size="sm"
				class="text-muted-foreground"
				href={data.order === 'desc' ? projectPath : `${projectPath}?order=desc`}
			>
				<ArrowDownUp />
				{data.order === 'asc' ? 'Oldest first' : 'Newest first'}
			</Button>
		</div>
	{/if}
</div>

{#snippet decisionRow(d: (typeof data.decisions)[number], full = false)}
	<li class="px-4 py-3 text-sm">
		<a
			href={resolve('/(app)/decisions/[id]', { id: d.id })}
			class={cn('font-medium hover:underline', full && 'text-[15px]')}
		>
			{d.title}
		</a>
		{#if full}
			{#if d.decision !== d.title}<p class="mt-0.5">{d.decision}</p>{/if}
			<p class="mt-0.5 line-clamp-2 text-muted-foreground">{d.reasoning}</p>
		{/if}
		<p class="mt-0.5 text-xs text-muted-foreground">
			{d.decidedAt.toLocaleDateString()}
			{#if d.revisitAt}
				·
				<span class={cn(isOverdue(d.revisitAt) && 'font-medium text-destructive')}>
					revisit {formatDay(d.revisitAt)}
				</span>
			{/if}
		</p>
	</li>
{/snippet}

{#snippet seeAll(href: string, label: string)}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- built from projectPath -->
	<Button variant="ghost" size="sm" class="text-muted-foreground" {href} data-sveltekit-noscroll>
		{label}
	</Button>
{/snippet}

{#if view === 'timeline'}
	<div
		class="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_1fr] 2xl:grid-cols-[minmax(0,1fr)_24rem]"
	>
		<!-- first on a phone, at the top of the side column otherwise -->
		<div class="lg:col-start-2 lg:row-start-1">
			<NextStep value={project.nextStep} suggestion={nextStop} />
		</div>
		<section class="min-w-0 lg:col-start-1 lg:row-span-2 lg:row-start-1" aria-label="Timeline">
			<CaptureBar
				projects={data.projects}
				today={data.today}
				defaultProject={{ id: project.id, title: project.title, slug: project.slug }}
				class="mb-8"
			/>

			{#if empty}
				<div class="mb-6">
					<EmptyState
						icon={PenLine}
						title="Nothing here yet"
						description="Write your first line above: what you're about to do, or what you just found out."
					/>
				</div>
			{/if}
			<Timeline days={data.timeline.days} today={data.today} />
			{#if data.timeline.truncated}
				<p class="mt-4 text-center text-xs text-muted-foreground">
					Showing the latest 300 lines. Search older ones in {terms.knowledge.label}.
				</p>
			{/if}
		</section>

		<!-- short on purpose: the tabs above have all of it (and are the way there on phones) -->
		<aside class="grid content-start gap-10 lg:col-start-2 lg:row-start-2">
			<Reference notes={data.reference} threadId={project.id} class="max-lg:hidden" />
			<Section title={terms.loops.label} count={data.open.length} class="max-lg:hidden">
				{#snippet action()}
					{#if data.open.length > PEEK}{@render seeAll(`${projectPath}?view=loops`, 'See all')}{/if}
				{/snippet}
				{#if data.open.length}
					<List>
						{#each data.open.slice(0, PEEK) as item (item.id)}
							<ItemRow {item} today={data.today} showProject={false} />
						{/each}
					</List>
				{:else}
					<EmptyState size="sm" title="Nothing open." />
				{/if}
			</Section>
			<Section title={terms.decisions.label} count={data.decisions.length} class="max-lg:hidden">
				{#snippet action()}
					{#if data.decisions.length > PEEK}
						{@render seeAll(`${projectPath}?view=decisions`, 'See all')}
					{/if}
				{/snippet}
				{#if data.decisions.length}
					<List>
						{#each data.decisions.slice(0, PEEK) as d (d.id)}{@render decisionRow(d)}{/each}
					</List>
				{:else}
					<EmptyState size="sm" title="No decisions yet." />
				{/if}
			</Section>
			{#if data.aiEnabled}<ProjectAiTools threadId={project.id} />{/if}
			<!-- comments matter once other people are in the project -->
			{#if data.sharing.members.length || data.comments.length}
				<Comments
					comments={data.comments}
					meId={data.user.id}
					canComment
					canModerate
					error={form && 'commentError' in form ? form.commentError : undefined}
				/>
			{/if}
		</aside>
	</div>
{:else if view === 'roadmap'}
	{#if roadOptions.length}
		<div class="mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
			<div class="text-lg font-semibold">
				{#if roadOptions.length > 1}
					<FilterWord label="Roadmap" options={roadOptions} quiet />
				{:else if ownRoad}
					{ownRoad.title}
				{/if}
			</div>
			<div class="flex items-center gap-2">
				{#if ownRoad}
					<Button
						variant="ghost"
						href={resolve('/(app)/roadmap/[id]/edit', { id: ownRoad.id })}
						class="text-muted-foreground"
					>
						<Pencil /> Edit
					</Button>
				{/if}
				<AddRoad projectId={project.id} hasPath={!!data.road.length} free={data.freeRoads} />
				{#if ownRoad}<OwnRoadMenu road={ownRoad} projects={data.projects} />{/if}
			</div>
		</div>
	{/if}
	{#if ownRoad}
		{#key ownRoad.id}<OwnRoad road={ownRoad} today={data.today} />{/key}
	{:else}
		<RoadView
			items={data.road}
			questions={data.open.filter((i) => i.type === 'LOOP')}
			goal={project.title}
			today={data.today}
			projectId={project.id}
			free={data.freeRoads}
		/>
	{/if}
{:else if view === 'loops'}
	{#if openGroups.length}
		<div class={cn('grid gap-10', openGroups.length > 1 && 'xl:grid-cols-2')}>
			{#each openGroups as g (g.title)}
				<Section title={g.title} count={g.items.length}>
					<List>
						{#each g.items as item (item.id)}
							<ItemRow {item} today={data.today} showProject={false} />
						{/each}
					</List>
				</Section>
			{/each}
		</div>
	{:else}
		<EmptyState
			icon={CircleDashed}
			title="Nothing open"
			description="To-dos and questions you write on the timeline wait here until they're settled."
		/>
	{/if}
{:else if view === 'decisions'}
	{#if data.decisions.length}
		<List label={terms.decisions.label}>
			{#each data.decisions as d (d.id)}{@render decisionRow(d, true)}{/each}
		</List>
	{:else}
		<EmptyState
			icon={Scale}
			title="No decisions yet"
			description="Record what you chose and why, so you don't have to work it out again."
		/>
	{/if}
	<Button
		variant="ghost"
		size="sm"
		class="mt-3 text-muted-foreground"
		href="{resolve('/(app)/decisions')}?status=ALL&thread={project.id}"
	>
		Include replaced and reversed ones
	</Button>
{:else}
	<Reference notes={data.reference} threadId={project.id} view="full" />
{/if}

<DecisionDialog bind:open={deciding} threadId={project.id} />

<ShareDialog
	bind:open={sharing}
	link={data.sharing.link}
	members={data.sharing.members}
	error={form && 'shareError' in form ? form.shareError : undefined}
/>

<Dialog.Root bind:open={editing}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>Rename or describe</Dialog.Title>
		</Dialog.Header>
		<Form id="edit-project" action="?/edit" success="Saved" class="grid gap-4">
			<label class="grid gap-1.5 text-sm font-medium">
				Name
				<Input name="title" required maxlength={120} value={project.title} />
				{#if editErrors?.title}
					<span class="text-sm font-normal text-destructive">{editErrors.title[0]}</span>
				{/if}
			</label>
			<label class="grid gap-1.5 text-sm font-medium">
				<span>Description <span class="font-normal text-muted-foreground">optional</span></span>
				<Textarea
					name="description"
					maxlength={500}
					rows={3}
					value={project.description ?? ''}
					placeholder="What is this project about?"
				/>
			</label>
		</Form>
		<Dialog.Footer>
			<Button variant="outline" onclick={() => (editing = false)}>Cancel</Button>
			<Button type="submit" form="edit-project">Save</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
