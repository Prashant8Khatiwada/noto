<script lang="ts">
	import { resolve } from '$app/paths';
	import Plus from '@lucide/svelte/icons/plus';
	import Scale from '@lucide/svelte/icons/scale';
	import Calendar from '@lucide/svelte/icons/calendar';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as NativeSelect from '#lib/components/ui/native-select/index.js';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import KindBadge from '#lib/components/app/KindBadge.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import DecisionFields from '#lib/components/decisions/DecisionFields.svelte';
	import { humanize } from '#lib/components/app/tones.js';
	import { DECISION_STATUSES } from '#lib/schemas/decision.js';
	import { terms } from '#lib/terms.js';
	import { cn } from '#lib/utils.js';
	import { formatDay, isOverdue } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const statuses = [...DECISION_STATUSES, 'ALL'] as const;
	// keep the project filter when switching status
	const threadParam = $derived(data.filters.thread ? `&thread=${data.filters.thread}` : '');

	let showForm = $state(false);
</script>

<PageHeader title={terms.decisions.label} description={terms.decisions.hint}>
	{#snippet actions()}
		{#if !showForm && !form?.errors}
			<Button onclick={() => (showForm = true)}><Plus /> Record a decision</Button>
		{/if}
	{/snippet}
</PageHeader>

{#if showForm || form?.errors}
	<Form action="?/create" class="mb-8 grid gap-4 rounded-xl border bg-card p-4">
		<h2 class="font-medium">New decision</h2>
		<DecisionFields values={form?.values} errors={form?.errors} threads={data.threads} />
		<div class="flex gap-2">
			<SubmitButton>Save decision</SubmitButton>
			<Button variant="ghost" onclick={() => (showForm = false)}>Cancel</Button>
		</div>
	</Form>
{/if}

<div class="flex flex-wrap items-center justify-between gap-3">
	<nav class="flex rounded-lg bg-muted p-1 text-sm" aria-label="Status">
		{#each statuses as s (s)}
			{@const active = data.filters.status === s}
			<a
				href="{resolve('/(app)/decisions')}?status={s}{threadParam}"
				aria-current={active ? 'page' : undefined}
				class={cn(
					'rounded-md px-3 py-1 font-medium capitalize transition',
					active
						? 'bg-background text-foreground shadow-sm'
						: 'text-muted-foreground hover:text-foreground'
				)}
			>
				{humanize(s)}
			</a>
		{/each}
	</nav>
	<form method="GET">
		<input type="hidden" name="status" value={data.filters.status} />
		<NativeSelect.Root
			name="thread"
			size="sm"
			aria-label="Filter by project"
			onchange={(e: Event & { currentTarget: HTMLSelectElement }) =>
				e.currentTarget.form?.requestSubmit()}
		>
			<NativeSelect.Option value="">All projects</NativeSelect.Option>
			{#each data.threads as t (t.id)}
				<NativeSelect.Option value={t.id} selected={data.filters.thread === t.id}>
					{t.title}
				</NativeSelect.Option>
			{/each}
		</NativeSelect.Root>
		<noscript><Button type="submit" size="sm" variant="outline">Filter</Button></noscript>
	</form>
</div>

<ul class="mt-4 grid gap-2">
	{#each data.decisions as d (d.id)}
		{@const due = d.status === 'ACTIVE' && isOverdue(d.revisitAt)}
		<li>
			<a
				href={resolve('/(app)/decisions/[id]', { id: d.id })}
				class={cn(
					'block rounded-xl border bg-card p-4 transition hover:shadow-md',
					d.status !== 'ACTIVE' && 'opacity-70'
				)}
			>
				<div class="flex items-start justify-between gap-3">
					<span class="font-medium">{d.title}</span>
					{#if d.status !== 'ACTIVE'}<KindBadge value={d.status} />{/if}
				</div>
				<p class="mt-1 text-sm text-muted-foreground">{d.decision}</p>
				<p class="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
					<span>decided {d.decidedAt.toLocaleDateString()}</span>
					{#if d.thread}<span>· {d.thread.title}</span>{/if}
					{#if d.revisitAt}
						<span
							class={cn(
								'inline-flex items-center gap-1',
								due && 'rounded bg-destructive/10 px-1.5 py-0.5 font-medium text-destructive'
							)}
						>
							<Calendar class="size-3" /> revisit {formatDay(d.revisitAt)}
						</span>
					{/if}
				</p>
			</a>
		</li>
	{:else}
		<li>
			<EmptyState
				icon={Scale}
				title="No decisions here"
				description="Record decisions as you make them, so “why did I choose this?” has an answer later."
			/>
		</li>
	{/each}
</ul>
