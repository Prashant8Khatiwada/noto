<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { DECISION_STATUSES } from '#lib/schemas/decision.js';
	import { formatDay, isOverdue } from '#lib/utils/time.js';
	import DecisionFields from '#lib/components/decisions/DecisionFields.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const statuses = [...DECISION_STATUSES, 'ALL'] as const;
	const label = (s: string) => s.toLowerCase();
	const date = (d: Date) => d.toLocaleDateString();
	// keep the thread filter when switching status
	const threadParam = $derived(data.filters.thread ? `&thread=${data.filters.thread}` : '');
</script>

<h1 class="text-xl font-medium">Decisions</h1>
<p class="text-sm text-neutral-500">What you decided, why, and what you rejected.</p>

<details class="mt-4 rounded border p-3" open={!!form?.errors}>
	<summary class="cursor-pointer text-sm font-medium">Record a decision</summary>
	<form method="POST" action="?/create" use:enhance class="mt-3 flex flex-col gap-3">
		<DecisionFields values={form?.values} errors={form?.errors} threads={data.threads} />
		<div>
			<button class="rounded bg-black px-4 py-2 text-sm text-white">Save decision</button>
		</div>
	</form>
</details>

<div class="mt-6 flex flex-wrap items-center gap-4 text-sm">
	<div class="flex gap-1">
		{#each statuses as s (s)}
			<a
				href="{resolve('/(app)/decisions')}?status={s}{threadParam}"
				class="rounded px-3 py-1 {data.filters.status === s
					? 'bg-black text-white'
					: 'border hover:bg-neutral-50'}"
			>
				{label(s)}
			</a>
		{/each}
	</div>
	<form method="GET" class="flex gap-1">
		<input type="hidden" name="status" value={data.filters.status} />
		<select name="thread" class="rounded border px-2 py-1 text-sm" aria-label="Filter by thread">
			<option value="">All threads</option>
			{#each data.threads as t (t.id)}
				<option value={t.id} selected={data.filters.thread === t.id}>{t.title}</option>
			{/each}
		</select>
		<button class="rounded border px-2 py-1 text-xs">Filter</button>
	</form>
</div>

<ul class="mt-4 space-y-2">
	{#each data.decisions as d (d.id)}
		<li class="rounded border p-3 text-sm {d.status !== 'ACTIVE' ? 'opacity-60' : ''}">
			<div class="flex items-start justify-between gap-4">
				<a
					href={resolve('/(app)/decisions/[id]', { id: d.id })}
					class="font-medium hover:underline"
				>
					{d.title}
				</a>
				{#if d.status !== 'ACTIVE'}
					<span class="rounded bg-neutral-100 px-2 py-0.5 text-xs">{label(d.status)}</span>
				{/if}
			</div>
			<p class="mt-1 text-neutral-700">{d.decision}</p>
			<p class="mt-1 text-xs text-neutral-400">
				decided {date(d.decidedAt)}
				{#if d.thread}
					·
					<a href={resolve('/(app)/threads/[slug]', { slug: d.thread.slug })} class="underline">
						{d.thread.title}
					</a>
				{/if}
				{#if d.revisitAt}
					·
					<span
						class={d.status === 'ACTIVE' && isOverdue(d.revisitAt)
							? 'font-medium text-red-600'
							: ''}
					>
						revisit {formatDay(d.revisitAt)}
					</span>
				{/if}
			</p>
		</li>
	{:else}
		<li class="text-sm text-neutral-500">No decisions match these filters.</li>
	{/each}
</ul>
