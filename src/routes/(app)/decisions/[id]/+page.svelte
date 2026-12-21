<script lang="ts">
	import { resolve } from '$app/paths';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import Calendar from '@lucide/svelte/icons/calendar';
	import GitBranch from '@lucide/svelte/icons/git-branch';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Badge from '#lib/components/ui/Badge.svelte';
	import ConfirmAction from '#lib/components/ui/ConfirmAction.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import SubmitButton from '#lib/components/ui/SubmitButton.svelte';
	import DecisionFields from '#lib/components/decisions/DecisionFields.svelte';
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
	// Supersede starts from the old decision's thread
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

<a
	href={resolve('/(app)/decisions')}
	class="inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900"
>
	<ArrowLeft class="size-4" /> Decisions
</a>

<header class="mt-3 mb-6">
	<div class="flex flex-wrap items-start justify-between gap-3">
		<h1 class="text-2xl font-semibold tracking-tight">{d.title}</h1>
		<Badge value={d.status} />
	</div>
	<p class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-zinc-500">
		<span>decided {date(d.decidedAt)}</span>
		{#if d.thread}
			·
			<a
				href={resolve('/(app)/threads/[slug]', { slug: d.thread.slug })}
				class="hover:text-zinc-900 hover:underline"
			>
				{d.thread.title}
			</a>
		{/if}
		{#if d.revisitAt}
			{@const due = d.status === 'ACTIVE' && isOverdue(d.revisitAt)}
			·
			<span
				class={[
					'inline-flex items-center gap-1',
					due && 'rounded bg-red-50 px-1.5 font-medium text-red-600'
				]}
			>
				<Calendar class="size-3.5" /> revisit {formatDay(d.revisitAt)}
			</span>
		{/if}
		{#if d.reversedAt}<span>· reversed {date(d.reversedAt)}</span>{/if}
	</p>
</header>

<div class="grid gap-8 lg:grid-cols-3">
	<div class="space-y-6 lg:col-span-2">
		{#if mode === 'edit'}
			<Form action="?/update" success="Decision updated" class="card space-y-4 p-4">
				<h2 class="font-medium">Edit decision</h2>
				<DecisionFields
					values={form?.form === 'edit' ? form.values : current}
					errors={form?.form === 'edit' ? form.errors : undefined}
					threads={data.threads}
				/>
				<div class="flex gap-2">
					<SubmitButton>Save changes</SubmitButton>
					<button type="button" class="btn btn-ghost" onclick={() => (mode = 'view')}>
						Cancel
					</button>
				</div>
			</Form>
		{:else if mode === 'supersede'}
			<Form action="?/supersede" class="card space-y-4 border-brand-100 p-4">
				<div>
					<h2 class="font-medium">Supersede with a new decision</h2>
					<p class="text-sm text-zinc-500">
						The new decision replaces this one. This one stays in your history, marked superseded.
					</p>
				</div>
				<DecisionFields
					values={form?.form === 'supersede' ? form.values : supersedeDefaults}
					errors={form?.form === 'supersede' ? form.errors : undefined}
					threads={data.threads}
				/>
				<div class="flex gap-2">
					<SubmitButton>Supersede</SubmitButton>
					<button type="button" class="btn btn-ghost" onclick={() => (mode = 'view')}>
						Cancel
					</button>
				</div>
			</Form>
		{:else}
			<article class="card divide-y divide-zinc-100">
				<section class="p-4">
					<h2 class="section-title">Decision</h2>
					<p class="mt-1.5 text-base whitespace-pre-wrap text-zinc-900">{d.decision}</p>
				</section>
				<section class="p-4">
					<h2 class="section-title">Reasoning</h2>
					<p class="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap text-zinc-700">
						{d.reasoning}
					</p>
				</section>
				{#if d.context}
					<section class="p-4">
						<h2 class="section-title">Context</h2>
						<p class="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap text-zinc-700">
							{d.context}
						</p>
					</section>
				{/if}
				{#if d.alternatives}
					<section class="p-4">
						<h2 class="section-title">Alternatives considered</h2>
						<p class="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap text-zinc-700">
							{d.alternatives}
						</p>
					</section>
				{/if}
			</article>

			<section class="card p-4">
				<h2 class="font-medium">Consequences</h2>
				<p class="text-sm text-zinc-500">What actually happened? Fill this in later.</p>
				<Form action="?/consequences" success="Consequences saved" class="mt-3 space-y-2">
					<textarea
						name="consequences"
						rows="3"
						aria-label="Consequences"
						placeholder="e.g. Worked well; the migration took a day longer than planned."
						class="input">{d.consequences ?? ''}</textarea
					>
					{#if form && 'form' in form && form.form === 'consequences'}
						<p class="text-xs text-red-600">{form.message}</p>
					{/if}
					<SubmitButton variant="secondary" size="sm">Save consequences</SubmitButton>
				</Form>
			</section>
		{/if}
	</div>

	<aside class="space-y-6">
		{#if mode === 'view'}
			<section class="card space-y-1 p-2">
				<button
					type="button"
					class="btn btn-ghost w-full justify-start"
					onclick={() => (mode = 'edit')}
				>
					<Pencil class="size-4" /> Edit
				</button>
				{#if d.status === 'ACTIVE'}
					<button
						type="button"
						class="btn btn-ghost w-full justify-start"
						onclick={() => (mode = 'supersede')}
					>
						<GitBranch class="size-4" /> Supersede with a new decision
					</button>
					<div class="px-1 pt-1">
						<ConfirmAction
							action="?/reverse"
							label="Mark as reversed…"
							question="Reverse this decision? It stays in your history."
							confirmLabel="Yes, reverse"
							success="Decision reversed"
						/>
						{#if form?.form === 'status'}<p class="mt-1 text-xs text-red-600">
								{form.message}
							</p>{/if}
					</div>
				{/if}
			</section>
		{/if}

		{#if data.chain.length > 1}
			<nav aria-label="Supersession chain" class="card p-4 text-sm">
				<h2 class="section-title mb-3">History of this decision</h2>
				<ol class="relative space-y-3 border-l border-zinc-200 pl-4">
					{#each data.chain as c (c.id)}
						<li class="relative">
							<span
								class={[
									'absolute top-1.5 -left-[21px] size-2.5 rounded-full ring-4 ring-white',
									c.id === d.id ? 'bg-brand-600' : 'bg-zinc-300'
								]}
							></span>
							{#if c.id === d.id}
								<p class="font-medium text-zinc-900">
									{c.title} <span class="text-xs font-normal text-zinc-400">(this one)</span>
								</p>
							{:else}
								<a
									href={resolve('/(app)/decisions/[id]', { id: c.id })}
									class="text-zinc-700 hover:text-zinc-900 hover:underline"
								>
									{c.title}
								</a>
							{/if}
							<p class="text-xs text-zinc-400">{c.status.toLowerCase()} · {date(c.decidedAt)}</p>
						</li>
					{/each}
				</ol>
				<p class="mt-3 text-xs text-zinc-500">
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
