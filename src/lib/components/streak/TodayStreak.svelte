<script lang="ts">
	// On Today: whether the day counts already, and if not, the step that would do it.
	import Flame from '@lucide/svelte/icons/flame';
	import type { Standing } from '#lib/streak.js';
	import { cn } from '#lib/utils.js';
	import Restore from './Restore.svelte';
	import { daysInARow, todaySays } from './says.js';
	import Week from './Week.svelte';

	type Props = { standing: Standing; next: { title: string; path: string } | null };
	let { standing, next }: Props = $props();
</script>

<section
	aria-label="Your streak"
	class="mb-10 flex flex-wrap items-center gap-x-8 gap-y-5 rounded-2xl border border-border/70 bg-card p-5 sm:px-6"
>
	<div class="flex min-w-0 flex-1 basis-72 items-center gap-4">
		<span
			class={cn(
				'grid size-12 shrink-0 place-items-center rounded-full transition-colors duration-500',
				standing.today ? 'bg-warning/15 text-warning' : 'bg-muted text-muted-foreground'
			)}
		>
			{#key standing.today}
				<Flame class={cn('size-6', standing.today && 'pop fill-warning/30')} aria-hidden="true" />
			{/key}
		</span>
		<div class="min-w-0">
			<h2 class="text-lg leading-7 font-semibold tracking-tight">
				{standing.days ? daysInARow(standing.days) : 'Begin a streak'}
			</h2>
			<p class="text-[15px] leading-6 text-muted-foreground">
				{todaySays(standing)}
				{#if !standing.today && next}
					<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved -->
					Next is
					<a href={next.path} class="font-medium text-primary hover:underline">{next.title}</a>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				{/if}
			</p>
		</div>
	</div>
	<Week week={standing.week} />
	{#if standing.lost}<div class="basis-full border-t pt-4"><Restore {standing} /></div>{/if}
</section>
