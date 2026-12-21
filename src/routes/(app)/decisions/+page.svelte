<script lang="ts">
	import { resolve } from '$app/paths';
	import Plus from '@lucide/svelte/icons/plus';
	import Scale from '@lucide/svelte/icons/scale';
	import Calendar from '@lucide/svelte/icons/calendar';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import SubmitButton from '#lib/components/ui/SubmitButton.svelte';
	import DecisionFields from '#lib/components/decisions/DecisionFields.svelte';
	import { humanize } from '#lib/components/ui/tones.js';
	import { DECISION_STATUSES } from '#lib/schemas/decision.js';
	import { formatDay, isOverdue } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const statuses = [...DECISION_STATUSES, 'ALL'] as const;
	// keep the thread filter when switching status
	const threadParam = $derived(data.filters.thread ? `&thread=${data.filters.thread}` : '');

	let showForm = $state(false);
</script>

<PageHeader title="Decisions" description="What you decided, why, and what you rejected.">
	{#snippet actions()}
		{#if !showForm && !form?.errors}
			<button class="btn btn-primary" onclick={() => (showForm = true)}>
				<Plus class="size-4" /> Record a decision
			</button>
		{/if}
	{/snippet}
</PageHeader>

{#if showForm || form?.errors}
	<Form action="?/create" class="card mb-8 space-y-4 p-4">
		<h2 class="font-medium">New decision</h2>
		<DecisionFields values={form?.values} errors={form?.errors} threads={data.threads} />
		<div class="flex gap-2">
			<SubmitButton>Save decision</SubmitButton>
			<button type="button" class="btn btn-ghost" onclick={() => (showForm = false)}>Cancel</button>
		</div>
	</Form>
{/if}

<div class="flex flex-wrap items-center justify-between gap-3">
	<nav class="flex rounded-lg bg-zinc-200/60 p-1 text-sm" aria-label="Status">
		{#each statuses as s (s)}
			{@const active = data.filters.status === s}
			<a
				href="{resolve('/(app)/decisions')}?status={s}{threadParam}"
				aria-current={active ? 'page' : undefined}
				class={[
					'rounded-md px-3 py-1 font-medium transition',
					active ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-900'
				]}
			>
				{humanize(s)}
			</a>
		{/each}
	</nav>
	<form method="GET" class="flex gap-1.5">
		<input type="hidden" name="status" value={data.filters.status} />
		<select
			name="thread"
			class="input input-sm w-auto"
			aria-label="Filter by thread"
			onchange={(e) => e.currentTarget.form?.requestSubmit()}
		>
			<option value="">All threads</option>
			{#each data.threads as t (t.id)}
				<option value={t.id} selected={data.filters.thread === t.id}>{t.title}</option>
			{/each}
		</select>
		<noscript><button class="btn btn-secondary btn-sm">Filter</button></noscript>
	</form>
</div>

<ul class="mt-4 space-y-2">
	{#each data.decisions as d (d.id)}
		{@const due = d.status === 'ACTIVE' && isOverdue(d.revisitAt)}
		<li>
			<a
				href={resolve('/(app)/decisions/[id]', { id: d.id })}
				class={['card card-hover block p-4', d.status !== 'ACTIVE' && 'opacity-70']}
			>
				<div class="flex items-start justify-between gap-3">
					<span class="font-medium">{d.title}</span>
					{#if d.status !== 'ACTIVE'}<Badge value={d.status} />{/if}
				</div>
				<p class="mt-1 text-sm text-zinc-600">{d.decision}</p>
				<p class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-400">
					<span>decided {d.decidedAt.toLocaleDateString()}</span>
					{#if d.thread}<span>· {d.thread.title}</span>{/if}
					{#if d.revisitAt}
						<span
							class={[
								'inline-flex items-center gap-1',
								due && 'rounded bg-red-50 px-1.5 py-0.5 font-medium text-red-600'
							]}
						>
							<Calendar class="size-3" /> revisit {formatDay(d.revisitAt)}
						</span>
					{/if}
				</p>
			</a>
		</li>
	{:else}
		<li>
			<EmptyState icon={Scale} title="No decisions match these filters.">
				Record decisions as you make them, so "why did I choose this?" has an answer later.
			</EmptyState>
		</li>
	{/each}
</ul>
