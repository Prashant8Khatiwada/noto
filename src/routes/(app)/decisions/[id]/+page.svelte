<script lang="ts">
	import { resolve } from '$app/paths';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import Calendar from '@lucide/svelte/icons/calendar';
	import Check from '@lucide/svelte/icons/check';
	import GitBranch from '@lucide/svelte/icons/git-branch';
	import Pencil from '@lucide/svelte/icons/pencil';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import ConfirmAction from '#lib/components/app/ConfirmAction.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import KindBadge from '#lib/components/app/KindBadge.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import DecisionFields from '#lib/components/decisions/DecisionFields.svelte';
	import { terms } from '#lib/terms.js';
	import { cn } from '#lib/utils.js';
	import { formatDay, isOverdue, toDateInput } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let d = $derived(data.decision);

	const date = (x: Date) => x.toLocaleDateString();

	// Current values, for pre-filling the edit form
	const current = $derived({
		title: d.title,
		decision: d.decision,
		reasoning: d.reasoning,
		context: d.context ?? '',
		alternatives: d.alternatives ?? '',
		threadId: d.threadId ?? '',
		revisitAt: toDateInput(d.revisitAt)
	});
	// Supersede starts from the old decision's project
	const supersedeDefaults = $derived({ threadId: d.threadId ?? '' });

	let mode = $state<'view' | 'edit' | 'supersede'>('view');
	// Keep a form open if the server sent it back with errors
	$effect(() => {
		if (form?.form === 'edit' || form?.form === 'supersede') mode = form.form;
	});
	// Back to view mode after a successful edit
	$effect(() => {
		if (form && 'saved' in form && form.saved === 'edit') mode = 'view';
	});
</script>

<svelte:head><title>{d.title} · Noto</title></svelte:head>

<a
	href={resolve('/(app)/decisions')}
	class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
>
	<ArrowLeft class="size-4" />
	{terms.decisions.label}
</a>

<header class="mt-3 mb-6">
	<div class="flex flex-wrap items-start justify-between gap-3">
		<h1 class="text-2xl font-semibold tracking-tight">{d.title}</h1>
		<KindBadge value={d.status} />
	</div>
	<p class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
		<span>decided {date(d.decidedAt)}</span>
		{#if d.thread}
			·
			<a
				href={resolve('/(app)/projects/[slug]', { slug: d.thread.slug })}
				class="hover:text-foreground hover:underline"
			>
				{d.thread.title}
			</a>
		{/if}
		{#if d.revisitAt}
			{@const due = d.status === 'ACTIVE' && isOverdue(d.revisitAt)}
			·
			<span
				class={cn(
					'inline-flex items-center gap-1',
					due && 'rounded bg-destructive/10 px-1.5 font-medium text-destructive'
				)}
			>
				<Calendar class="size-3.5" /> revisit {formatDay(d.revisitAt)}
			</span>
		{/if}
		{#if d.reversedAt}<span>· reversed {date(d.reversedAt)}</span>{/if}
	</p>
</header>

<div class="grid gap-8 lg:grid-cols-3">
	<div class="grid content-start gap-6 lg:col-span-2">
		{#if mode === 'edit'}
			<Form
				action="?/update"
				success="Decision updated"
				class="grid gap-4 rounded-xl border bg-card p-4"
			>
				<h2 class="font-medium">Edit decision</h2>
				<DecisionFields
					values={form?.form === 'edit' ? form.values : current}
					errors={form?.form === 'edit' ? form.errors : undefined}
					threads={data.threads}
				/>
				<div class="flex gap-2">
					<SubmitButton>Save changes</SubmitButton>
					<Button variant="ghost" onclick={() => (mode = 'view')}>Cancel</Button>
				</div>
			</Form>
		{:else if mode === 'supersede'}
			<Form action="?/supersede" class="grid gap-4 rounded-xl border border-primary/30 bg-card p-4">
				<div>
					<h2 class="font-medium">Replace with a new decision</h2>
					<p class="text-sm text-muted-foreground">
						The new decision takes over. This one stays in your history, marked superseded.
					</p>
				</div>
				<DecisionFields
					values={form?.form === 'supersede' ? form.values : supersedeDefaults}
					errors={form?.form === 'supersede' ? form.errors : undefined}
					threads={data.threads}
				/>
				<div class="flex gap-2">
					<SubmitButton>Replace decision</SubmitButton>
					<Button variant="ghost" onclick={() => (mode = 'view')}>Cancel</Button>
				</div>
			</Form>
		{:else}
			<article class="divide-y rounded-xl border bg-card">
				<section class="p-4">
					<h2 class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
						Decision
					</h2>
					<p class="mt-1.5 text-base whitespace-pre-wrap">{d.decision}</p>
				</section>
				<section class="p-4">
					<h2 class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Why</h2>
					<p class="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap">{d.reasoning}</p>
				</section>
				{#if d.context}
					<section class="p-4">
						<h2 class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
							Context
						</h2>
						<p class="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap">{d.context}</p>
					</section>
				{/if}
				{#if d.alternatives}
					<section class="p-4">
						<h2 class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
							Rejected options
						</h2>
						<p class="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap">{d.alternatives}</p>
					</section>
				{/if}
				{#if d.closedItems.length}
					<section class="p-4">
						<h2 class="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
							Settled {d.closedItems.length === 1 ? 'this open loop' : 'these open loops'}
						</h2>
						<ul class="mt-1.5 grid gap-1 text-sm">
							{#each d.closedItems as item (item.id)}
								<li class="flex items-start gap-2">
									<Check class="mt-0.5 size-4 shrink-0 text-success" />
									<span>{item.body}</span>
								</li>
							{/each}
						</ul>
					</section>
				{/if}
			</article>

			<section class="rounded-xl border bg-card p-4">
				<h2 class="font-medium">How did it turn out?</h2>
				<p class="text-sm text-muted-foreground">
					Come back later and note what actually happened.
				</p>
				<Form action="?/consequences" success="Saved" class="mt-3 grid gap-2">
					<Textarea
						name="consequences"
						rows={3}
						aria-label="How it turned out"
						placeholder="e.g. Worked well; the move took a day longer than planned."
						value={d.consequences ?? ''}
					/>
					{#if form && 'form' in form && form.form === 'consequences'}
						<p class="text-xs text-destructive">{form.message}</p>
					{/if}
					<div><SubmitButton variant="outline" size="sm">Save</SubmitButton></div>
				</Form>
			</section>
		{/if}
	</div>

	<aside class="grid content-start gap-6">
		{#if mode === 'view'}
			<section class="grid gap-1 rounded-xl border bg-card p-2">
				<Button variant="ghost" class="justify-start" onclick={() => (mode = 'edit')}>
					<Pencil /> Edit
				</Button>
				{#if d.status === 'ACTIVE'}
					<Button variant="ghost" class="justify-start" onclick={() => (mode = 'supersede')}>
						<GitBranch /> Replace with a new decision
					</Button>
					<div class="px-1 pt-1">
						<ConfirmAction
							action="?/reverse"
							label="Mark as reversed…"
							question="Reverse this decision? It stays in your history."
							confirmLabel="Yes, reverse"
							success="Decision reversed"
						/>
						{#if form?.form === 'status'}<p class="mt-1 text-xs text-destructive">
								{form.message}
							</p>{/if}
					</div>
				{/if}
			</section>
		{/if}

		{#if data.chain.length > 1}
			<nav aria-label="History of this decision" class="rounded-xl border bg-card p-4 text-sm">
				<h2 class="mb-3 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
					History of this decision
				</h2>
				<ol class="relative grid gap-3 border-l pl-4">
					{#each data.chain as c (c.id)}
						<li class="relative">
							<span
								class={cn(
									'absolute top-1.5 -left-[21px] size-2.5 rounded-full ring-4 ring-card',
									c.id === d.id ? 'bg-primary' : 'bg-muted-foreground/40'
								)}
							></span>
							{#if c.id === d.id}
								<p class="font-medium">
									{c.title}
									<span class="text-xs font-normal text-muted-foreground">(this one)</span>
								</p>
							{:else}
								<a href={resolve('/(app)/decisions/[id]', { id: c.id })} class="hover:underline">
									{c.title}
								</a>
							{/if}
							<p class="text-xs text-muted-foreground">
								{c.status.toLowerCase()} · {date(c.decidedAt)}
							</p>
						</li>
					{/each}
				</ol>
				<p class="mt-3 text-xs text-muted-foreground">
					{#if d.supersedes}Replaces
						<a href={resolve('/(app)/decisions/[id]', { id: d.supersedes.id })} class="underline">
							{d.supersedes.title}
						</a>.
					{/if}
					{#if d.supersededBy}Replaced by
						<a href={resolve('/(app)/decisions/[id]', { id: d.supersededBy.id })} class="underline">
							{d.supersededBy.title}
						</a>.
					{/if}
				</p>
			</nav>
		{/if}
	</aside>
</div>
