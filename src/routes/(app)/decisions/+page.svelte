<script lang="ts">
	import { resolve } from '$app/paths';
	import Plus from '@lucide/svelte/icons/plus';
	import DecisionIcon from '#lib/components/app/icons/DecisionIcon.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import Message from '#lib/components/app/Message.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import List from '#lib/components/app/List.svelte';
	import FilterWord from '#lib/components/app/FilterWord.svelte';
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

<PageHeader title={terms.decisions.label}>
	{#snippet sentence()}
		Every
		<FilterWord
			label="Status"
			options={statuses.map((s) => ({
				label: s === 'ALL' ? 'All' : humanize(s),
				word: s === 'ALL' ? 'recorded' : humanize(s).toLowerCase(),
				active: data.filters.status === s,
				href: `${path}?status=${s}${threadParam}`
			}))}
		/> decision from
		<FilterWord
			label="Project"
			options={[{ id: '', title: 'Every project' }, ...data.threads].map((t) => ({
				label: t.title,
				word: t.id ? undefined : 'every project',
				active: (data.filters.thread ?? '') === t.id,
				href: `${path}?status=${data.filters.status}${t.id && `&thread=${t.id}`}`
			}))}
		/>, and why.
	{/snippet}
	{#snippet actions()}
		<Button onclick={() => (deciding = true)}><Plus /> Record a decision</Button>
	{/snippet}
</PageHeader>

{#if data.decisions.length}
	<List>
		{#each data.decisions as d (d.id)}
			{@const due = d.status === 'ACTIVE' && isOverdue(d.revisitAt)}
			<li>
				<a
					href={resolve('/(app)/decisions/[id]', { id: d.id })}
					class="flex items-start gap-3 px-4 py-3 text-sm transition hover:bg-muted/30"
				>
					<DecisionIcon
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
	<Message
		title="No decisions here"
		description="Record decisions as you make them, so “why did I choose this?” has an answer later."
	/>
{/if}

<DecisionDialog bind:open={deciding} threadId={data.filters.thread ?? null} chooseProject />
