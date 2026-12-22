<script lang="ts">
	import { resolve } from '$app/paths';
	import Check from '@lucide/svelte/icons/check';
	import CornerDownRight from '@lucide/svelte/icons/corner-down-right';
	import Flag from '@lucide/svelte/icons/flag';
	import Scale from '@lucide/svelte/icons/scale';
	import X from '@lucide/svelte/icons/x';
	import KindBadge from '#lib/components/app/KindBadge.svelte';
	import ItemRow from './ItemRow.svelte';
	import { dayLabel, longDayLabel, type Day } from '#lib/utils/day.js';
	import type { TimelineDay } from '#lib/server/repositories/timeline.js';

	let { days, today }: { days: TimelineDay[]; today: Day } = $props();
</script>

<!-- A small line for things that happened, as opposed to things written -->
{#snippet event(icon: typeof Check, tone: string, label: string, text = '', note = '')}
	{@const Icon = icon}
	<li class="flex items-start gap-3 px-3 py-1 text-sm text-muted-foreground">
		<span class="mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-full {tone}">
			<Icon class="size-3" />
		</span>
		<div class="min-w-0 flex-1">
			<span class="font-medium text-foreground">{label}</span>
			{text}
			{#if note}<span class="block text-xs">{note}</span>{/if}
		</div>
	</li>
{/snippet}

<div class="grid gap-6">
	{#each days as d (d.day)}
		<section aria-label={longDayLabel(d.day)}>
			<h3
				class="sticky top-0 z-10 -mx-1 mb-2 bg-background/90 px-1 py-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase backdrop-blur"
			>
				{dayLabel(d.day, today)}
				{#if d.day !== today && dayLabel(d.day, today).length <= 9}
					<span class="font-normal normal-case">· {longDayLabel(d.day)}</span>
				{/if}
			</h3>
			<ol class="grid gap-2">
				{#each d.entries as e (e.key)}
					{#if e.kind === 'item'}
						<ItemRow item={e.item} {today} showProject={false} />
					{:else if e.kind === 'closed'}
						{@const item = e.item}
						{@const dropped = item.status === 'DROPPED'}
						{@render event(
							dropped ? X : Check,
							dropped ? 'bg-muted' : 'bg-success/15 text-success',
							dropped ? 'Dropped:' : item.type === 'LOOP' ? 'Answered:' : 'Done:',
							item.body,
							item.resolution ? `Outcome: ${item.resolution}` : ''
						)}
					{:else if e.kind === 'decision'}
						{@const dec = e.decision}
						<li class="rounded-xl border border-success/30 bg-success/5 p-3 text-sm">
							<div class="flex items-start gap-3">
								<span
									class="mt-0.5 grid size-4.5 shrink-0 place-items-center rounded-full bg-success/15 text-success"
								>
									<Scale class="size-3" />
								</span>
								<div class="min-w-0 flex-1">
									<p class="flex flex-wrap items-center gap-2">
										<span class="text-xs font-medium text-success">Decided</span>
										<a
											href={resolve('/(app)/decisions/[id]', { id: dec.id })}
											class="font-medium hover:underline"
										>
											{dec.title}
										</a>
										{#if dec.status !== 'ACTIVE'}<KindBadge value={dec.status} />{/if}
									</p>
									{#if dec.decision !== dec.title}<p class="mt-0.5">{dec.decision}</p>{/if}
									<p class="mt-1 line-clamp-2 text-muted-foreground">Why: {dec.reasoning}</p>
									{#if dec.closed.length}
										<ul class="mt-2 grid gap-0.5 text-xs text-muted-foreground">
											{#each dec.closed as c (c.id)}
												<li class="flex items-start gap-1.5">
													<Check class="mt-0.5 size-3 shrink-0 text-success" />
													<span>Settled: {c.body}</span>
												</li>
											{/each}
										</ul>
									{/if}
								</div>
							</div>
						</li>
					{:else if e.kind === 'nextStep'}
						{@render event(
							CornerDownRight,
							'bg-primary/10 text-primary',
							e.text ? 'Next step:' : 'Next step cleared',
							e.text ?? ''
						)}
					{:else if e.kind === 'started'}
						{@render event(Flag, 'bg-muted', 'Project started')}
					{/if}
				{/each}
			</ol>
		</section>
	{/each}
</div>
