<script lang="ts">
	import { resolve } from '$app/paths';
	import Plus from '@lucide/svelte/icons/plus';
	import Scale from '@lucide/svelte/icons/scale';
	import { Button } from '#lib/components/ui/button/index.js';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import List from '#lib/components/app/List.svelte';
	import FilterMenu from '#lib/components/app/FilterMenu.svelte';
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

	const path = resolve('/(app)/decisions');

	let deciding = $state(false);
</script>

<PageHeader title={terms.decisions.label} description={terms.decisions.hint}>
	{#snippet actions()}
		<Button onclick={() => (deciding = true)}><Plus /> Record a decision</Button>
	{/snippet}
</PageHeader>

<div class="mb-6 -ml-3.5 flex flex-wrap items-center gap-2">
	<FilterMenu
		label="Status"
		options={statuses.map((s) => ({
			label: s === 'ALL' ? 'All' : humanize(s),
			active: data.filters.status === s,
			href: `${path}?status=${s}${threadParam}`
		}))}
	/>
	<FilterMenu
		label="Project"
		options={[{ id: '', title: 'All projects' }, ...data.threads].map((t) => ({
			label: t.title,
			active: (data.filters.thread ?? '') === t.id,
			href: `${path}?status=${data.filters.status}${t.id && `&thread=${t.id}`}`
		}))}
	/>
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
