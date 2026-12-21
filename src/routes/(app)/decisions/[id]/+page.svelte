<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { formatDay, isOverdue, toDateInput } from '#lib/utils/time.js';
	import DecisionFields from '#lib/components/decisions/DecisionFields.svelte';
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

	let confirmReverse = $state(false);
</script>

<a href={resolve('/(app)/decisions')} class="text-sm text-neutral-500 hover:underline">
	← Decisions
</a>

<div class="mt-2 flex items-start justify-between gap-4">
	<h1 class="text-2xl font-medium">{d.title}</h1>
	<span
		class="rounded px-2 py-0.5 text-xs {d.status === 'ACTIVE'
			? 'bg-green-100 text-green-800'
			: 'bg-neutral-100'}"
	>
		{d.status.toLowerCase()}
	</span>
</div>
<p class="text-sm text-neutral-500">
	decided {date(d.decidedAt)}
	{#if d.thread}
		·
		<a href={resolve('/(app)/threads/[slug]', { slug: d.thread.slug })} class="underline">
			{d.thread.title}
		</a>
	{/if}
	{#if d.revisitAt}
		·
		<span class={d.status === 'ACTIVE' && isOverdue(d.revisitAt) ? 'font-medium text-red-600' : ''}>
			revisit {formatDay(d.revisitAt)}
		</span>
	{/if}
	{#if d.reversedAt}· reversed {date(d.reversedAt)}{/if}
</p>

{#if data.chain.length > 1}
	<nav aria-label="Supersession chain" class="mt-4 rounded border bg-neutral-50 p-3 text-sm">
		<p class="mb-2 text-xs font-medium text-neutral-500">History of this decision</p>
		<ol class="flex flex-col gap-1">
			{#each data.chain as c, i (c.id)}
				<li class="flex items-center gap-2">
					<span class="text-xs text-neutral-400">{i + 1}.</span>
					{#if c.id === d.id}
						<span class="font-medium">{c.title}</span>
						<span class="text-xs text-neutral-400">(this one)</span>
					{:else}
						<a href={resolve('/(app)/decisions/[id]', { id: c.id })} class="underline">{c.title}</a>
					{/if}
					<span class="text-xs text-neutral-400">
						{c.status.toLowerCase()} · {date(c.decidedAt)}
					</span>
				</li>
			{/each}
		</ol>
		<p class="mt-2 text-xs text-neutral-500">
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

<dl class="mt-6 space-y-4 text-sm">
	<div>
		<dt class="font-medium">Decision</dt>
		<dd class="mt-1 whitespace-pre-wrap">{d.decision}</dd>
	</div>
	<div>
		<dt class="font-medium">Reasoning</dt>
		<dd class="mt-1 whitespace-pre-wrap">{d.reasoning}</dd>
	</div>
	{#if d.context}
		<div>
			<dt class="font-medium">Context</dt>
			<dd class="mt-1 whitespace-pre-wrap">{d.context}</dd>
		</div>
	{/if}
	{#if d.alternatives}
		<div>
			<dt class="font-medium">Alternatives considered</dt>
			<dd class="mt-1 whitespace-pre-wrap">{d.alternatives}</dd>
		</div>
	{/if}
</dl>

<section class="mt-6 rounded border p-4">
	<h2 class="text-sm font-medium">Consequences</h2>
	<p class="text-xs text-neutral-500">What actually happened? Fill this in later.</p>
	<form method="POST" action="?/consequences" use:enhance class="mt-2 flex flex-col gap-2">
		<textarea name="consequences" rows="3" class="rounded border px-3 py-2 text-sm"
			>{d.consequences ?? ''}</textarea
		>
		<div class="flex items-center gap-3">
			<button class="rounded border px-3 py-1.5 text-sm">Save consequences</button>
			{#if form && 'saved' in form && form.saved === 'consequences'}
				<span class="text-xs text-green-700">Saved</span>
			{/if}
			{#if form && 'form' in form && form.form === 'consequences'}
				<span class="text-xs text-red-600">{form.message}</span>
			{/if}
		</div>
	</form>
</section>

<details class="mt-6 rounded border p-4" open={form?.form === 'edit'}>
	<summary class="cursor-pointer text-sm font-medium">Edit</summary>
	<form method="POST" action="?/update" use:enhance class="mt-3 flex flex-col gap-3">
		<DecisionFields
			values={form?.form === 'edit' ? form.values : current}
			errors={form?.form === 'edit' ? form.errors : undefined}
			threads={data.threads}
		/>
		<div class="flex items-center gap-3">
			<button class="rounded bg-black px-4 py-2 text-sm text-white">Save changes</button>
			{#if form && 'saved' in form && form.saved === 'edit'}
				<span class="text-xs text-green-700">Saved</span>
			{/if}
		</div>
	</form>
</details>

{#if d.status === 'ACTIVE'}
	<details class="mt-4 rounded border p-4" open={form?.form === 'supersede'}>
		<summary class="cursor-pointer text-sm font-medium">Supersede with a new decision</summary>
		<p class="mt-2 text-xs text-neutral-500">
			Records a new decision that replaces this one. This one is kept, marked superseded.
		</p>
		<form method="POST" action="?/supersede" use:enhance class="mt-3 flex flex-col gap-3">
			<DecisionFields
				values={form?.form === 'supersede' ? form.values : supersedeDefaults}
				errors={form?.form === 'supersede' ? form.errors : undefined}
				threads={data.threads}
			/>
			<div>
				<button class="rounded bg-black px-4 py-2 text-sm text-white">Supersede</button>
			</div>
		</form>
	</details>

	<div class="mt-4 rounded border p-4">
		{#if !confirmReverse}
			<button class="text-sm text-red-700 underline" onclick={() => (confirmReverse = true)}>
				Mark as reversed…
			</button>
		{:else}
			<form method="POST" action="?/reverse" use:enhance class="flex items-center gap-3 text-sm">
				<span>Reverse this decision? It stays in your history.</span>
				<button class="rounded bg-red-700 px-3 py-1.5 text-white">Yes, reverse</button>
				<button type="button" class="underline" onclick={() => (confirmReverse = false)}>
					Cancel
				</button>
			</form>
		{/if}
		{#if form?.form === 'status'}<p class="mt-2 text-xs text-red-600">{form.message}</p>{/if}
	</div>
{/if}
