<script lang="ts">
	// Looking back at seven days: what moved, and nothing about what didn't.
	import { resolve } from '$app/paths';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Coffee from '@lucide/svelte/icons/coffee';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import List from '#lib/components/app/List.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import RoadRow from '#lib/components/roadmap/RoadRow.svelte';
	import { stageStop } from '#lib/components/roadmap/stops.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { addDays, dateToDay, dayLabel, spanLabel } from '#lib/utils/day.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const w = $derived(data.week);
	const path = resolve('/(app)/today/week');
	const later = $derived(addDays(w.to, 7));
	let all = $state(false);
	const FEW = 12;
	const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
</script>

{#snippet from(project: { title: string; slug: string } | null)}
	{#if project}
		<a
			href={resolve('/(app)/projects/[slug]', { slug: project.slug })}
			class="max-w-2/5 shrink-0 truncate text-sm text-muted-foreground hover:text-foreground hover:underline"
		>
			{project.title}
		</a>
	{/if}
{/snippet}

<PageHeader
	title={spanLabel(w.from, w.to)}
	tabTitle="Your week"
	description={data.quiet ? undefined : `${data.summary}.`}
>
	{#snippet actions()}
		<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved above -->
		<nav class="flex items-center gap-1" aria-label="Weeks">
			<Button
				variant="ghost"
				size="icon-sm"
				href="{path}?to={addDays(w.to, -7)}"
				aria-label="The week before"
			>
				<ChevronLeft />
			</Button>
			{#if w.to < data.today}
				<Button
					variant="ghost"
					size="icon-sm"
					href={later < data.today ? `${path}?to=${later}` : path}
					aria-label="The week after"
				>
					<ChevronRight />
				</Button>
			{/if}
		</nav>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{/snippet}
</PageHeader>

{#if data.quiet}
	<EmptyState
		icon={Coffee}
		title="A quiet week"
		description="Nothing was ticked off or decided. That’s fine too."
	/>
{:else}
	<div class="grid gap-12">
		{#if w.roads.length}
			<Section title="Your roads">
				<ul class="divide-y border-y">
					{#each w.roads as r (r.id)}
						<RoadRow
							href={resolve('/(app)/roadmap/[id]', { id: r.id })}
							title={r.title}
							hint={r.next ? `Next: ${r.next}` : 'You got there'}
							meta={r.reached ? `${plural(r.reached, 'stop')} reached` : plural(r.steps, 'step')}
							stops={r.stages.map(stageStop)}
						/>
					{/each}
				</ul>
			</Section>
		{/if}
		<div class="grid items-start gap-x-12 gap-y-12 lg:grid-cols-2">
			{#if w.done.length}
				<Section title="Done" count={w.done.length}>
					<List>
						{#each all ? w.done : w.done.slice(0, FEW) as i (i.id)}
							<li class="flex items-baseline justify-between gap-4 px-4 py-2.5">
								<span class="min-w-0 text-[15px] leading-6">{i.title}</span>
								{@render from(i.project)}
							</li>
						{/each}
					</List>
					{#if w.done.length > FEW}
						<Button
							variant="ghost"
							size="sm"
							class="mt-2 text-muted-foreground"
							onclick={() => (all = !all)}
						>
							{all ? 'Show fewer' : `Show all ${w.done.length}`}
						</Button>
					{/if}
				</Section>
			{/if}
			{#if w.answered.length || w.decided.length || w.waiting}
				<div class="grid gap-12">
					{#if w.answered.length}
						<Section title="Found out" count={w.answered.length}>
							<List>
								{#each w.answered as i (i.id)}
									<li class="px-4 py-3">
										<p class="text-[15px] leading-6">{i.title}</p>
										{#if i.answer}<p class="mt-0.5 leading-6 text-muted-foreground">
												{i.answer}
											</p>{/if}
									</li>
								{/each}
							</List>
						</Section>
					{/if}
					{#if w.decided.length}
						<Section title="Decided" count={w.decided.length}>
							<List>
								{#each w.decided as d (d.id)}
									<li class="flex items-baseline justify-between gap-4 px-4 py-2.5">
										<a
											href={resolve('/(app)/decisions/[id]', { id: d.id })}
											class="min-w-0 text-[15px] leading-6 hover:underline"
										>
											{d.title}
										</a>
										{@render from(d.thread)}
									</li>
								{/each}
							</List>
						</Section>
					{/if}
					{#if w.waiting}
						<Section title="Still waiting for an answer">
							<List>
								<li class="px-4 py-3">
									<p class="text-[15px] leading-6">{w.waiting.title}</p>
									<p class="mt-0.5 text-sm text-muted-foreground">
										since {dayLabel(dateToDay(w.waiting.createdAt), data.today)}
									</p>
								</li>
							</List>
						</Section>
					{/if}
				</div>
			{/if}
		</div>
	</div>
{/if}
