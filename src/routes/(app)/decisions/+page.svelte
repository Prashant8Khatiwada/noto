<script lang="ts">
	import { resolve } from '$app/paths';
	import Plus from '@lucide/svelte/icons/plus';
	import Scale from '@lucide/svelte/icons/scale';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as NativeSelect from '#lib/components/ui/native-select/index.js';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import List from '#lib/components/app/List.svelte';
	import Segmented from '#lib/components/app/Segmented.svelte';
	import DecisionDialog from '#lib/components/items/DecisionDialog.svelte';
	import { humanize } from '#lib/components/app/tones.js';
	import { DECISION_STATUSES } from '#lib/schemas/decision.js';
	import { terms } from '#lib/terms.js';
	import { cn } from '#lib/utils.js';
	import { formatDay, isOverdue } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const statuses = [...DECISION_STATUSES, 'ALL'] as const;
	// keep the project filter when switching status
	const threadParam = $derived(data.filters.thread ? `&thread=${data.filters.thread}` : '');

	let deciding = $state(false);
</script>

<PageHeader title={terms.decisions.label} description={terms.decisions.hint}>
	{#snippet actions()}
		<Button onclick={() => (deciding = true)}><Plus /> Record a decision</Button>
	{/snippet}
</PageHeader>

<div class="mb-8 flex flex-wrap items-center justify-between gap-3">
	<Segmented
		label="Status"
		options={statuses.map((s) => ({
			label: s === 'ALL' ? 'All' : humanize(s),
			active: data.filters.status === s,
			href: `${resolve('/(app)/decisions')}?status=${s}${threadParam}`
		}))}
	/>
	<form method="GET">
		<input type="hidden" name="status" value={data.filters.status} />
		<NativeSelect.Root
			name="thread"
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

{#if data.decisions.length}
	<List>
		{#each data.decisions as d (d.id)}
			{@const due = d.status === 'ACTIVE' && isOverdue(d.revisitAt)}
			<li>
				<a
					href={resolve('/(app)/decisions/[id]', { id: d.id })}
					class="flex items-start gap-3 px-4 py-3 text-sm transition hover:bg-muted/30"
				>
					<Scale
						class={cn(
							'mt-1 size-4 shrink-0',
							d.status === 'ACTIVE' ? 'text-success' : 'text-muted-foreground'
						)}
					/>
					<span class="min-w-0 flex-1">
						<span
							class={cn(
								'block text-[15px] leading-6 font-medium',
								d.status !== 'ACTIVE' && 'text-muted-foreground'
							)}
						>
							{d.title}
						</span>
						{#if d.decision !== d.title}
							<span class="mt-0.5 block text-muted-foreground">{d.decision}</span>
						{/if}
						<span class="mt-1 block text-xs text-muted-foreground">
							{#if d.status !== 'ACTIVE'}{humanize(d.status)} ·{/if}
							{d.decidedAt.toLocaleDateString()}
							{#if d.thread}· {d.thread.title}{/if}
							{#if d.revisitAt}
								·
								<span class={cn(due && 'font-medium text-destructive')}>
									revisit {formatDay(d.revisitAt)}
								</span>
							{/if}
						</span>
					</span>
				</a>
			</li>
		{/each}
	</List>
{:else}
	<EmptyState
		icon={Scale}
		title="No decisions here"
		description="Record decisions as you make them, so “why did I choose this?” has an answer later."
	/>
{/if}

<DecisionDialog bind:open={deciding} threadId={data.filters.thread ?? null} chooseProject />
