<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ArrowDownUp from '@lucide/svelte/icons/arrow-down-up';
	import CornerDownRight from '@lucide/svelte/icons/corner-down-right';
	import Scale from '@lucide/svelte/icons/scale';
	import PenLine from '@lucide/svelte/icons/pen-line';
	import Pencil from '@lucide/svelte/icons/pencil';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import ConfirmAction from '#lib/components/app/ConfirmAction.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import Form from '#lib/components/app/Form.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import DecisionDialog from '#lib/components/items/DecisionDialog.svelte';
	import ItemRow from '#lib/components/items/ItemRow.svelte';
	import Timeline from '#lib/components/items/Timeline.svelte';
	import CaptureBar from '#lib/components/items/CaptureBar.svelte';
	import { terms } from '#lib/terms.js';
	import { cn } from '#lib/utils.js';
	import { formatDay, isOverdue, timeAgo } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let editing = $state(false);
	// a rename moves to the new address, which reuses this component: start closed
	afterNavigate(() => (editing = false));
	const editErrors = $derived(form && 'errors' in form ? form.errors : null);
	// a failed save keeps the form open with its message
	$effect(() => {
		if (editErrors) editing = true;
		else if (form && 'saved' in form) editing = false;
	});
	let project = $derived(data.thread);
	let deciding = $state(false);
	const empty = $derived(
		data.timeline.days.every((d) => d.entries.every((e) => e.kind === 'started'))
	);
</script>

<svelte:head><title>{project.title} · Noto</title></svelte:head>

<a
	href={resolve('/(app)/projects')}
	class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
>
	<ArrowLeft class="size-4" />
	{terms.projects.label}
</a>

<header class="mt-3 mb-6">
	{#if editing}
		<Form action="?/edit" success="Saved" class="grid max-w-xl gap-3 rounded-xl border bg-card p-4">
			<label class="grid gap-1.5 text-sm font-medium">
				Name
				<Input name="title" required maxlength={120} value={project.title} />
			</label>
			{#if editErrors?.title}<p class="text-sm text-destructive">{editErrors.title[0]}</p>{/if}
			<label class="grid gap-1.5 text-sm font-medium">
				<span>Description <span class="font-normal text-muted-foreground">optional</span></span>
				<Textarea
					name="description"
					maxlength={500}
					rows={2}
					value={project.description ?? ''}
					placeholder="What is this project about?"
				/>
			</label>
			<div class="flex flex-wrap items-center gap-2">
				<SubmitButton>Save</SubmitButton>
				<Button variant="ghost" onclick={() => (editing = false)}>Cancel</Button>
				<div class="ml-auto">
					<ConfirmAction
						action="?/delete"
						label="Delete project"
						question="Delete it? Its notes, to-dos and decisions are kept, just not in a project."
						confirmLabel="Delete"
					/>
				</div>
			</div>
		</Form>
	{:else}
		<div class="flex items-start justify-between gap-3">
			<h1 class="text-2xl font-semibold tracking-tight">{project.title}</h1>
			<Button
				variant="ghost"
				size="sm"
				class="shrink-0 text-muted-foreground"
				onclick={() => (editing = true)}
			>
				<Pencil /> Edit
			</Button>
		</div>
		{#if project.description}<p class="mt-1 text-muted-foreground">{project.description}</p>{/if}
		<p class="mt-1 text-sm text-muted-foreground">Last active {timeAgo(project.lastActivityAt)}</p>
	{/if}
</header>

<!-- Next step: the first thing you see when you come back -->
<section class="mb-8 rounded-xl border border-primary/20 bg-accent/60 p-4">
	<h2 class="flex items-center gap-1.5 text-sm font-semibold text-accent-foreground">
		<CornerDownRight class="size-4" /> Next step
	</h2>
	<p class="text-xs text-muted-foreground">
		The one thing to do next time you open this project. It shows on Today, and every change is kept
		in the timeline.
	</p>
	<Form action="?/setNextStep" success="Next step saved" class="mt-2 flex gap-2">
		<Input
			name="nextStep"
			value={project.nextStep ?? ''}
			placeholder="e.g. Email the landlord about the move-in date"
			aria-label="Next step"
			class="h-9 flex-1 bg-background"
		/>
		<SubmitButton size="lg" variant="outline">Save</SubmitButton>
	</Form>
</section>

<div class="grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
	<!-- The story so far -->
	<section aria-labelledby="timeline-title" class="min-w-0">
		<div class="mb-3 flex items-end justify-between gap-3">
			<div>
				<h2 id="timeline-title" class="text-sm font-semibold">Timeline</h2>
				<p class="text-xs text-muted-foreground">Everything in this project, as it happened.</p>
			</div>
			<div class="flex shrink-0 items-center gap-1">
				<!-- on phones the side column is far below, so offer this here too -->
				<Button
					variant="ghost"
					size="sm"
					class="text-muted-foreground lg:hidden"
					onclick={() => (deciding = true)}
				>
					<Scale /> Decision
				</Button>
				<Button
					variant="ghost"
					size="sm"
					class="text-muted-foreground"
					href={data.order === 'asc'
						? resolve('/(app)/projects/[slug]', { slug: project.slug })
						: `${resolve('/(app)/projects/[slug]', { slug: project.slug })}?order=asc`}
				>
					<ArrowDownUp />
					{data.order === 'asc' ? 'Oldest first' : 'Newest first'}
				</Button>
			</div>
		</div>

		<CaptureBar
			projects={data.projects}
			today={data.today}
			defaultProject={{ id: project.id, title: project.title, slug: project.slug }}
			class="mb-6"
		/>

		{#if empty}
			<div
				class="mb-4 flex items-center gap-3 rounded-xl border border-dashed p-5 text-sm text-muted-foreground"
			>
				<PenLine class="size-5 shrink-0" />
				<p>Nothing here yet. Your first line could be what you're about to do.</p>
			</div>
		{/if}
		<Timeline days={data.timeline.days} today={data.today} />
		{#if data.timeline.truncated}
			<p class="mt-4 text-center text-xs text-muted-foreground">
				Showing the latest 300 lines. Search older ones in {terms.knowledge.label}.
			</p>
		{/if}
	</section>

	<aside class="grid content-start gap-8">
		<section aria-labelledby="open-title">
			<h2 id="open-title" class="mb-1 text-sm font-semibold">
				{terms.loops.label}
				<span class="font-normal text-muted-foreground">{data.open.length}</span>
			</h2>
			<p class="mb-3 text-xs text-muted-foreground">What this project is still waiting on.</p>
			<ul class="grid gap-2">
				{#each data.open as item (item.id)}
					<ItemRow {item} today={data.today} showProject={false} />
				{:else}
					<li class="text-sm text-muted-foreground">Nothing open here.</li>
				{/each}
			</ul>
		</section>

		<section aria-labelledby="decisions-title">
			<div class="mb-3 flex items-baseline justify-between">
				<h2 id="decisions-title" class="text-sm font-semibold">{terms.decisions.label}</h2>
				<a
					href="{resolve('/(app)/decisions')}?status=ALL&thread={project.id}"
					class="text-xs text-muted-foreground hover:text-foreground"
				>
					View all
				</a>
			</div>
			<ul class="grid gap-2">
				{#each data.decisions as d (d.id)}
					<li class="rounded-xl border bg-card p-3 text-sm">
						<a
							href={resolve('/(app)/decisions/[id]', { id: d.id })}
							class="font-medium hover:underline"
						>
							{d.title}
						</a>
						{#if d.decision !== d.title}<p class="mt-0.5 text-muted-foreground">
								{d.decision}
							</p>{/if}
						<p class="mt-1 text-xs text-muted-foreground">
							{d.decidedAt.toLocaleDateString()}
							{#if d.revisitAt}
								·
								<span class={cn(isOverdue(d.revisitAt) && 'font-medium text-destructive')}>
									revisit {formatDay(d.revisitAt)}
								</span>
							{/if}
						</p>
					</li>
				{:else}
					<li class="text-sm text-muted-foreground">
						No decisions yet. Record one when you choose between options.
					</li>
				{/each}
			</ul>
			<Button variant="outline" class="mt-3 w-full" onclick={() => (deciding = true)}>
				<Scale /> Record a decision
			</Button>
		</section>
	</aside>
</div>

<DecisionDialog bind:open={deciding} threadId={project.id} />
