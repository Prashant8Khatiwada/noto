<script lang="ts">
	import { resolve } from '$app/paths';
	import Plus from '@lucide/svelte/icons/plus';
	import Scale from '@lucide/svelte/icons/scale';
	import { Button } from '#lib/components/ui/button/index.js';
	import { goto } from '$app/navigation';
	import Picker from '#lib/components/app/Picker.svelte';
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

	function filterProject(thread: string) {
		const q = thread ? `&thread=${thread}` : '';
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the path is resolved here
		void goto(`${resolve('/(app)/decisions')}?status=${data.filters.status}${q}`);
	}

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
	<Picker
		label="Filter by project"
		class="w-56"
		value={data.filters.thread ?? ''}
		options={[
			{ value: '', label: 'All projects' },
			...data.threads.map((t) => ({ value: t.id, label: t.title }))
		]}
		onchange={filterProject}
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
