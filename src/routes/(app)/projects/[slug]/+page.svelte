<script lang="ts">
	import { resolve } from '$app/paths';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import CornerDownRight from '@lucide/svelte/icons/corner-down-right';
	import Scale from '@lucide/svelte/icons/scale';
	import NotebookPen from '@lucide/svelte/icons/notebook-pen';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import Form from '#lib/components/app/Form.svelte';
	import KindBadge from '#lib/components/app/KindBadge.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import DecisionFields from '#lib/components/decisions/DecisionFields.svelte';
	import ItemRow from '#lib/components/items/ItemRow.svelte';
	import { terms } from '#lib/terms.js';
	import { cn } from '#lib/utils.js';
	import { formatDay, isOverdue, timeAgo } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let project = $derived(data.thread);

	let showDecisionForm = $state(false);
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
	<div class="flex flex-wrap items-center gap-3">
		<h1 class="text-2xl font-semibold tracking-tight">{project.title}</h1>
		<KindBadge value={project.kind} />
	</div>
	{#if project.description}<p class="mt-1 text-muted-foreground">{project.description}</p>{/if}
	<p class="mt-1 text-sm text-muted-foreground">Last active {timeAgo(project.lastActivityAt)}</p>
</header>

<!-- Next step: the first thing you see when you come back -->
<section class="mb-8 rounded-xl border border-primary/20 bg-accent/60 p-4">
	<h2 class="flex items-center gap-1.5 text-sm font-semibold text-accent-foreground">
		<CornerDownRight class="size-4" /> Next step
	</h2>
	<p class="text-xs text-muted-foreground">
		The one thing to do next time you open this project. It shows on Today.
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

<div class="grid gap-8 lg:grid-cols-3">
	<!-- Notes -->
	<section class="lg:col-span-2">
		<h2 class="mb-1 text-sm font-semibold">Notes</h2>
		<p class="mb-3 text-xs text-muted-foreground">
			Write in the bar at the top: on this page, everything you capture goes into this project.
		</p>
		<ol class="grid gap-2">
			{#each data.notes as item (item.id)}
				<ItemRow {item} today={data.today} showProject={false} />
			{:else}
				<li class="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
					<NotebookPen class="mx-auto mb-2 size-5" />
					No notes yet. Your first one could be what you're about to do.
				</li>
			{/each}
		</ol>
	</section>

	<aside class="grid content-start gap-8">
		<!-- Open loops -->
		<section>
			<h2 class="mb-1 text-sm font-semibold">{terms.loops.label}</h2>
			<p class="mb-3 text-xs text-muted-foreground">
				Type "[] …" for a to-do or "? …" for a question.
			</p>
			<ul class="grid gap-2">
				{#each data.open as item (item.id)}
					<ItemRow {item} today={data.today} showProject={false} />
				{:else}
					<li class="text-sm text-muted-foreground">Nothing open here.</li>
				{/each}
			</ul>
		</section>

		<!-- Decisions -->
		<section>
			<div class="mb-3 flex items-baseline justify-between">
				<h2 class="text-sm font-semibold">{terms.decisions.label}</h2>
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
						<p class="mt-0.5 text-muted-foreground">{d.decision}</p>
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

			{#if showDecisionForm || form?.decisionErrors}
				<Form
					action="?/recordDecision"
					reset
					success="Decision recorded"
					class="mt-3 grid gap-3 rounded-xl border bg-card p-3"
				>
					<DecisionFields values={form?.decisionValues} errors={form?.decisionErrors} compact />
					<div class="flex gap-2">
						<SubmitButton size="sm">Save decision</SubmitButton>
						<Button variant="ghost" size="sm" onclick={() => (showDecisionForm = false)}>
							Cancel
						</Button>
					</div>
				</Form>
			{:else}
				<Button variant="outline" class="mt-3 w-full" onclick={() => (showDecisionForm = true)}>
					<Scale /> Record a decision
				</Button>
			{/if}
		</section>
	</aside>
</div>
