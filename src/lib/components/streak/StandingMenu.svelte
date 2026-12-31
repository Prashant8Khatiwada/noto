<script lang="ts">
	// The streak and the points, in the top bar of every page. They count up when they grow,
	// and say by how much.
	import { untrack } from 'svelte';
	import { cubicOut } from 'svelte/easing';
	import { fly } from 'svelte/transition';
	import { prefersReducedMotion, Tween } from 'svelte/motion';
	import Flame from '@lucide/svelte/icons/flame';
	import Star from '@lucide/svelte/icons/star';
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { POINTS_A_RESTORE, toNextRestore, type Standing } from '#lib/streak.js';
	import { cn } from '#lib/utils.js';
	import { moment } from './moment.svelte.js';
	import Restore from './Restore.svelte';
	import { daysInARow, todaySays } from './says.js';
	import Week from './Week.svelte';

	let { standing }: { standing: Standing } = $props();

	let open = $state(false);
	// svelte-ignore state_referenced_locally
	const points = new Tween(standing.points, { duration: 900, easing: cubicOut });
	// svelte-ignore state_referenced_locally
	let was = { points: standing.points, days: standing.days };
	/** what just grew */
	let news = $state<{ points: number; days: number } | null>(null);
	const { points: now, days } = $derived(standing);
	$effect(() => {
		const grown = { points: Math.max(0, now - was.points), days: days > was.days ? days : 0 };
		was = { points: now, days };
		untrack(() => void points.set(now, prefersReducedMotion.current ? { duration: 0 } : undefined));
		if (grown.points || grown.days)
			untrack(
				() =>
					(news = {
						points: grown.points + (news?.points ?? 0),
						days: grown.days || (news?.days ?? 0)
					})
			);
	});
	// said once nothing lies over it, and for a moment
	const shown = $derived(moment.open ? null : news);
	$effect(() => {
		if (!shown) return;
		const t = setTimeout(() => (news = null), 3600);
		return () => clearTimeout(t);
	});
	const move = $derived(prefersReducedMotion.current ? { duration: 0 } : { y: -8, duration: 260 });
</script>

<div class="relative">
	<Popover.Root bind:open>
		<Popover.Trigger>
			{#snippet child({ props })}
				<Button
					{...props}
					variant="outline"
					size="sm"
					class={cn('gap-1.5 tabular-nums', open && 'bg-muted')}
					aria-label="Streak: {daysInARow(standing.days)}. {standing.points} points"
					title="Your streak and points"
				>
					{#key shown?.days}
						<Flame
							class={cn(
								'size-4',
								shown?.days && 'pop',
								standing.today ? 'fill-warning/30 text-warning' : 'text-muted-foreground'
							)}
						/>
					{/key}
					{standing.days}
					{#key shown?.points}
						<Star class={cn('ml-1 size-4 text-primary', shown?.points && 'pop fill-primary/30')} />
					{/key}
					{Math.round(points.current)}
				</Button>
			{/snippet}
		</Popover.Trigger>
		<Popover.Content align="end" sideOffset={8} class="w-80 gap-5 rounded-2xl p-5">
			<div>
				<p class="flex items-center gap-2 text-lg leading-7 font-semibold">
					<Flame
						class={cn(
							'size-5',
							standing.today ? 'fill-warning/30 text-warning' : 'text-muted-foreground'
						)}
						aria-hidden="true"
					/>
					{standing.days ? daysInARow(standing.days) : 'No streak yet'}
				</p>
				<p class="mt-0.5 text-muted-foreground">{todaySays(standing)}</p>
			</div>
			<Week week={standing.week} />
			{#if standing.lost}<Restore {standing} />{/if}
			<div class="grid gap-2 border-t pt-4">
				<p class="flex items-center justify-between gap-3">
					<span class="flex items-center gap-2 font-medium">
						<Star class="size-4 text-primary" aria-hidden="true" />
						{standing.points} points
					</span>
					<span class="text-muted-foreground">
						{standing.restores}
						{standing.restores === 1 ? 'restore' : 'restores'}
					</span>
				</p>
				<div class="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden="true">
					<div
						class="h-full rounded-full bg-primary transition-[width] duration-700"
						style:width="{((standing.points % POINTS_A_RESTORE) / POINTS_A_RESTORE) * 100}%"
					></div>
				</div>
				<p class="text-xs text-muted-foreground">
					{toNextRestore(standing.points)} more points bring another restore.
				</p>
			</div>
			<div class="flex items-center justify-between gap-3 text-muted-foreground">
				{#if standing.best > 1}<span>Longest: {standing.best} days</span>{/if}
				<a
					href={resolve('/(app)/journal')}
					class="ml-auto font-medium text-primary hover:underline"
					onclick={() => (open = false)}
				>
					Your journal
				</a>
			</div>
		</Popover.Content>
	</Popover.Root>
	<div role="status" class="pointer-events-none absolute top-full right-0 mt-3">
		{#if shown && !open}
			<p
				transition:fly={move}
				class="flex items-center gap-4 rounded-xl bg-popover px-4 py-3 text-base font-semibold whitespace-nowrap text-popover-foreground shadow-lg ring-1 ring-foreground/10"
				data-news
			>
				{#if shown.points}
					<span class="flex items-center gap-2">
						<Star class="pop size-5 fill-primary/30 text-primary" aria-hidden="true" />
						+{shown.points} points
					</span>
				{/if}
				{#if shown.days}
					<span class="flex items-center gap-2">
						<Flame class="pop size-5 fill-warning/30 text-warning" aria-hidden="true" />
						{shown.days === 1 ? 'A streak begins' : daysInARow(shown.days)}
					</span>
				{/if}
			</p>
		{/if}
	</div>
</div>
