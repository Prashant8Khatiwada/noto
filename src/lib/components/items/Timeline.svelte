<script lang="ts">
	import { resolve } from '$app/paths';
	import Check from '@lucide/svelte/icons/check';
	import CornerDownRight from '@lucide/svelte/icons/corner-down-right';
	import Flag from '@lucide/svelte/icons/flag';
	import DecisionIcon from '#lib/components/app/icons/DecisionIcon.svelte';
	import List from '#lib/components/app/List.svelte';
	import ItemRow from './ItemRow.svelte';
	import { dayLabel, longDayLabel, type Day } from '#lib/utils/day.js';
	import type { TimelineDay } from '#lib/server/repositories/timeline.js';

	let { days, today }: { days: TimelineDay[]; today: Day } = $props();

	const heading = (d: Day) => {
		const rel = dayLabel(d, today);
		return d === today || rel.length > 9 ? rel : `${rel} · ${longDayLabel(d)}`;
	};
</script>

<!-- A quiet row for things that happened, as opposed to things written -->
{#snippet event(icon: typeof Check, label: string, text = '')}
	{@const Icon = icon}
	<li class="flex items-start gap-3 px-4 py-2 text-sm text-muted-foreground">
		<span class="grid h-5 w-4.5 shrink-0 place-items-center"><Icon class="size-3.5" /></span>
		<p class="min-w-0 flex-1">
			<span class="text-foreground/80">{label}</span>
			{text}
		</p>
	</li>
{/snippet}

<div class="grid gap-6">
	{#each days as d (d.day)}
		<section aria-label={longDayLabel(d.day)}>
			<h3 class="mb-2 px-1 text-xs font-medium text-muted-foreground">{heading(d.day)}</h3>
			<List>
				{#each d.entries as e (e.key)}
					{#if e.kind === 'item'}
						<ItemRow item={e.item} {today} showProject={false} />
					{:else if e.kind === 'decision'}
						{@const dec = e.decision}
						<li class="flex items-start gap-3 bg-success/5 px-4 py-3 text-sm">
							<span class="grid h-6 w-4.5 shrink-0 place-items-center text-success">
								<DecisionIcon class="size-4" />
							</span>
							<div class="min-w-0 flex-1">
								<a
									href={resolve('/(app)/decisions/[id]', { id: dec.id })}
									class="text-[15px] leading-6 font-medium hover:underline"
								>
									{dec.decision}
								</a>
								<p class="mt-0.5 text-xs text-muted-foreground">
									<span class="font-medium text-success">Decided</span>
									{#if dec.status === 'SUPERSEDED'}· Superseded{:else if dec.status === 'REVERSED'}·
										Reversed{/if}
									{#if dec.title !== dec.decision}· {dec.title}{/if}
								</p>
								<p class="mt-1 line-clamp-2 text-sm text-muted-foreground">{dec.reasoning}</p>
								{#if dec.closed.length}
									<ul class="mt-2 grid gap-1 text-sm text-muted-foreground">
										{#each dec.closed as c (c.id)}
											<li class="flex items-start gap-2">
												<Check class="mt-0.5 size-3.5 shrink-0 text-success" />
												<span>Settled: {c.body}</span>
											</li>
										{/each}
									</ul>
								{/if}
							</div>
						</li>
					{:else if e.kind === 'nextStep'}
						{@render event(
							CornerDownRight,
							e.text ? 'Next step:' : 'Next step cleared',
							e.text ?? ''
						)}
					{:else if e.kind === 'started'}
						{@render event(Flag, 'Project started')}
					{/if}
				{/each}
			</List>
		</section>
	{/each}
</div>
