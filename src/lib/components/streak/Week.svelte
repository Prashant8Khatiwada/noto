<script lang="ts">
	// The last seven days, those with a step on them filled.
	import Check from '@lucide/svelte/icons/check';
	import type { Standing } from '#lib/streak.js';
	import { dayToDate, longDayLabel } from '#lib/utils/day.js';
	import { cn } from '#lib/utils.js';

	let { week }: { week: Standing['week'] } = $props();
	const letter = (day: string) =>
		dayToDate(day).toLocaleDateString('en', { weekday: 'narrow', timeZone: 'UTC' });
</script>

<ul class="flex gap-1.5" aria-label="The last seven days">
	{#each week as d, i (d.day)}
		<li class="grid justify-items-center gap-1 text-xs text-muted-foreground">
			<span aria-hidden="true">{letter(d.day)}</span>
			<span
				title={longDayLabel(d.day)}
				class={cn(
					'grid size-7 place-items-center rounded-full transition-colors duration-500',
					d.moved ? 'bg-warning/20 text-warning' : 'bg-muted',
					i === week.length - 1 && 'ring-2 ring-warning/50'
				)}
			>
				{#if d.moved}<Check class="pop size-4" aria-hidden="true" />{/if}
				<span class="sr-only">{longDayLabel(d.day)}: {d.moved ? 'done' : 'nothing'}</span>
			</span>
		</li>
	{/each}
</ul>
