<script lang="ts">
	import { resolve } from '$app/paths';
	import Check from '@lucide/svelte/icons/check';
	import GitBranch from '@lucide/svelte/icons/git-branch';
	import Pencil from '@lucide/svelte/icons/pencil';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import ConfirmAction from '#lib/components/app/ConfirmAction.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import { humanize } from '#lib/components/app/tones.js';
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

<PageHeader
	title={d.title}
	crumbs={[{ label: terms.decisions.label, href: resolve('/(app)/decisions') }]}
>
	{#snippet meta()}
		{#if d.status !== 'ACTIVE'}
			<span class="font-medium text-foreground">{humanize(d.status)}</span>
			<span aria-hidden="true">·</span>
		{/if}
		<span>Decided {date(d.decidedAt)}</span>
		{#if d.thread}
			<span aria-hidden="true">·</span>
			<a
				href={resolve('/(app)/projects/[slug]', { slug: d.thread.slug })}
				class="hover:text-foreground hover:underline"
			>
				{d.thread.title}
			</a>
		{/if}
		{#if d.revisitAt}
			{@const due = d.status === 'ACTIVE' && isOverdue(d.revisitAt)}
			<span aria-hidden="true">·</span>
			<span class={cn(due && 'font-medium text-destructive')}>
				Revisit {formatDay(d.revisitAt)}
			</span>
		{/if}
		{#if d.reversedAt}
			<span aria-hidden="true">·</span>
			<span>Reversed {date(d.reversedAt)}</span>
		{/if}
	{/snippet}
	{#snippet actions()}
		{#if mode === 'view'}
			<Button variant="ghost" onclick={() => (mode = 'edit')}><Pencil /> Edit</Button>
			{#if d.status === 'ACTIVE'}
				<Button variant="outline" onclick={() => (mode = 'supersede')}>
					<GitBranch /> Replace
				</Button>
			{/if}
		{/if}
	{/snippet}
</PageHeader>

<div class="grid gap-10 lg:grid-cols-[minmax(0,1fr)_18rem]">
	<div class="grid min-w-0 content-start gap-10">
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
			<article class="divide-y rounded-xl border bg-card shadow-xs">
				<section class="px-5 py-4">
					<h2 class="text-sm font-semibold">Decision</h2>
					<p class="mt-1.5 text-[15px] leading-6 whitespace-pre-wrap">{d.decision}</p>
				</section>
				<section class="px-5 py-4">
					<h2 class="text-sm font-semibold">Why</h2>
					<p class="mt-1.5 text-sm leading-6 whitespace-pre-wrap text-muted-foreground">
						{d.reasoning}
					</p>
				</section>
				{#if d.context}
					<section class="px-5 py-4">
						<h2 class="text-sm font-semibold">Context</h2>
						<p class="mt-1.5 text-sm leading-6 whitespace-pre-wrap text-muted-foreground">
							{d.context}
						</p>
					</section>
				{/if}
				{#if d.alternatives}
					<section class="px-5 py-4">
						<h2 class="text-sm font-semibold">Rejected options</h2>
						<p class="mt-1.5 text-sm leading-6 whitespace-pre-wrap text-muted-foreground">
							{d.alternatives}
						</p>
					</section>
				{/if}
				{#if d.closedItems.length}
					<section class="px-5 py-4">
						<h2 class="text-sm font-semibold">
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

			<Section title="How it turned out">
				<Form action="?/consequences" success="Saved" class="grid gap-2">
					<Textarea
						name="consequences"
						rows={3}
						aria-label="How it turned out"
						placeholder="Come back later and note what actually happened."
						value={d.consequences ?? ''}
					/>
					{#if form && 'form' in form && form.form === 'consequences'}
						<p class="text-sm text-destructive">{form.message}</p>
					{/if}
					<div><SubmitButton variant="outline">Save</SubmitButton></div>
				</Form>
			</Section>

			{#if d.status === 'ACTIVE'}
				<div
					class="flex flex-wrap items-center justify-between gap-2 border-t pt-4 text-sm text-muted-foreground"
				>
					<span>Changed your mind without a replacement?</span>
					<ConfirmAction
						action="?/reverse"
						label="Mark as reversed"
						question="Reverse this decision?"
						description="It stays in your history, marked as reversed."
						confirmLabel="Reverse"
						success="Decision reversed"
					/>
				</div>
				{#if form?.form === 'status'}<p class="text-sm text-destructive">{form.message}</p>{/if}
			{/if}
		{/if}
	</div>

	<aside class="grid content-start gap-6">
		{#if data.chain.length > 1}
			<nav aria-label="History of this decision" class="text-sm">
				<h2 class="mb-3 text-sm font-semibold">History</h2>
				<ol class="relative grid gap-3 border-l pl-4">
					{#each data.chain as c (c.id)}
						<li class="relative">
							<span
								class={cn(
									'absolute top-1.5 -left-[21px] size-2.5 rounded-full ring-4 ring-background',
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
