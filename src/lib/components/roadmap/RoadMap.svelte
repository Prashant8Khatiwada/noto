<script lang="ts">
	// The road to a project's goal. Stops are to-dos, the stones between them are
	// their steps, and the more steps a stop has the higher its ground (contour
	// lines). The marker walks forward as things get done.
	import { onMount } from 'svelte';
	import { cubicInOut } from 'svelte/easing';
	import { prefersReducedMotion, Tween } from 'svelte/motion';
	import Check from '@lucide/svelte/icons/check';
	import Flag from '@lucide/svelte/icons/flag';
	import { contours, layRoad, lengthAt, progress, stopName, type Stop } from '#lib/roadmap.js';
	import { cn } from '#lib/utils.js';
	import { dayLabel, type Day } from '#lib/utils/day.js';

	type Props = {
		/** in order: see inOrder() */
		stops: Stop[];
		goal: string;
		today: Day;
		selected?: string | null;
		onselect?: (id: string) => void;
	};
	let { stops, goal, today, selected = null, onselect }: Props = $props();

	let width = $state(0);
	const road = $derived(layRoad(stops.length + 1, width || 1080));
	const reached = $derived(progress(stops));
	const here = $derived(stops.findIndex((s) => !s.done));
	const arrived = $derived(here < 0 && stops.length > 0);
	const target = $derived(arrived ? road.length : lengthAt(road, reached));

	const walk = new Tween(0, { duration: 1100, easing: cubicInOut });
	let shown = false;
	onMount(() => {
		shown = true;
	});
	$effect(() => {
		// a resize redraws the road, so the marker jumps with it; progress is walked
		void walk.set(target, {
			duration: prefersReducedMotion.current || !shown ? 0 : 1100
		});
	});
	const marker = $derived(road.pointAt(walk.current));

	const stones = $derived(
		stops.flatMap((s, i) => {
			const from = i ? road.stops[i - 1].at : 0;
			const gap = road.stops[i].at - from;
			return s.steps.map((step, k) => ({
				id: step.id,
				done: step.done || s.done,
				...road.pointAt(from + (gap * (k + 1)) / (s.steps.length + 1))
			}));
		})
	);
</script>

<div bind:clientWidth={width} class="relative w-full" style="height:{road.height}px">
	<svg
		class="absolute inset-0 size-full overflow-visible"
		viewBox="0 0 {width || 1080} {road.height}"
		preserveAspectRatio="none"
		aria-hidden="true"
	>
		{#if !road.upright}
			{#each stops as s, i (s.id)}
				<g
					fill="none"
					class={cn(
						'transition-[stroke] duration-500',
						i === here || s.done ? 'stroke-primary/20' : 'stroke-foreground/7'
					)}
				>
					{#each contours(s.id, s.steps.length, road.stops[i]) as d, k (k)}<path {d} />{/each}
				</g>
			{/each}
		{/if}
		<g fill="none" stroke-linecap="round" stroke-linejoin="round">
			<path d={road.d} stroke-width="16" class="stroke-background" />
			<path d={road.d} stroke-width="12" class="stroke-secondary" />
			<path
				d={road.d}
				stroke-width="12"
				class="road-walked stroke-primary"
				stroke-dasharray="{walk.current} {road.length + 20}"
				opacity={walk.current > 1 ? 1 : 0}
			/>
		</g>
		{#each stones as s (s.id)}
			<circle
				cx={s.x}
				cy={s.y}
				r="2.5"
				class={s.done ? 'fill-primary-foreground' : 'fill-muted-foreground/60'}
			/>
		{/each}
	</svg>

	<ol>
		{#each stops as s, i (s.id)}
			{@const at = road.stops[i]}
			{@const name = stopName(s.body)}
			{@const now = i === here}
			{@const doneSteps = s.steps.filter((x) => x.done).length}
			<li>
				<svelte:element
					this={onselect ? 'button' : 'div'}
					type={onselect ? 'button' : undefined}
					role={onselect ? undefined : 'group'}
					aria-pressed={onselect ? selected === s.id : undefined}
					onclick={onselect ? () => onselect(s.id) : undefined}
					class={cn(
						'group/stop absolute flex rounded-xl outline-none',
						road.upright ? 'items-start gap-5 text-left' : 'flex-col items-center text-center'
					)}
					style={road.upright
						? `left:${at.x - 16}px;top:${at.y - 16}px;width:${(width || 360) - 12}px`
						: `left:${at.x - (road.column - 60) / 2}px;top:${at.y - 16}px;width:${road.column - 60}px`}
				>
					<span
						class={cn(
							'grid size-8 shrink-0 place-items-center rounded-full border-2 text-xs font-semibold tabular-nums transition group-hover/stop:scale-110 group-focus-visible/stop:ring-4 group-focus-visible/stop:ring-ring/50',
							s.done && 'border-primary bg-primary text-primary-foreground',
							now && 'border-primary bg-background text-primary',
							!s.done && !now && 'border-border bg-card text-muted-foreground',
							selected === s.id && 'ring-4 ring-primary/25'
						)}
					>
						{#if s.done}<Check class="size-4" />{:else}{i + 1}{/if}
					</span>
					<span class={cn('min-w-0', road.upright ? 'flex-1 pt-0.5 pr-3' : 'mt-3 w-full')}>
						{#if s.day || name.phase}
							<span
								class={cn(
									'block text-xs',
									now ? 'font-medium text-primary' : 'text-muted-foreground'
								)}
							>
								{[name.phase, s.day && !s.done && dayLabel(s.day, today)]
									.filter(Boolean)
									.join(' · ')}
							</span>
						{/if}
						<span
							class={cn(
								'mt-0.5 line-clamp-2 text-sm leading-5 text-pretty transition-colors group-hover/stop:text-foreground',
								now || selected === s.id ? 'font-medium text-foreground' : 'text-foreground/75',
								s.done && 'text-muted-foreground'
							)}
						>
							{name.title}
						</span>
						{#if s.steps.length && !s.done}
							<span class="mt-1 block text-xs text-muted-foreground tabular-nums">
								{doneSteps} of {s.steps.length}
								{s.steps.length === 1 ? 'step' : 'steps'}
							</span>
						{/if}
					</span>
				</svelte:element>
			</li>
		{/each}
		<!-- where it all leads -->
		<li
			class={cn(
				'absolute flex',
				road.upright ? 'items-start gap-5' : 'flex-col items-center text-center'
			)}
			style={road.upright
				? `left:${road.stops[stops.length].x - 22}px;top:${road.stops[stops.length].y - 22}px;width:${(width || 360) - 8}px`
				: `left:${road.stops[stops.length].x - (road.column - 48) / 2}px;top:${road.stops[stops.length].y - 22}px;width:${road.column - 48}px`}
		>
			<span
				class={cn(
					'grid size-11 shrink-0 place-items-center rounded-full border-2 transition-colors',
					arrived
						? 'border-success bg-success text-background'
						: 'border-foreground/80 bg-background text-foreground'
				)}
			>
				<Flag class="size-5" />
			</span>
			<span class={cn('min-w-0', road.upright ? 'flex-1 pt-2.5' : 'mt-2.5 w-full')}>
				<span class="line-clamp-3 text-sm leading-5 font-semibold text-pretty">{goal}</span>
				{#if arrived}<span class="mt-1 block text-xs text-success">You got there</span>{/if}
			</span>
		</li>
	</ol>

	{#if !arrived && stops.length}
		<!-- you are here -->
		<div
			class="pointer-events-none absolute"
			style="transform:translate({marker.x}px,{marker.y}px)"
			aria-hidden="true"
		>
			<span
				class="absolute -top-2 -left-2 size-4 rounded-full bg-primary/50 motion-safe:animate-ping"
			></span>
			<span
				class="absolute -top-2 -left-2 size-4 rounded-full border-3 border-primary bg-background"
			></span>
			<span
				class={cn(
					'absolute rounded-full bg-primary px-2.5 py-1 text-xs font-medium whitespace-nowrap text-primary-foreground shadow-sm',
					road.upright ? '-top-3 left-6 hidden' : 'bottom-4',
					marker.x < 60 ? '-left-3' : '-translate-x-1/2'
				)}
			>
				You are here
			</span>
		</div>
	{/if}
</div>

<style>
	:global(.dark) .road-walked {
		filter: drop-shadow(0 0 8px color-mix(in oklab, var(--primary) 55%, transparent));
	}
</style>
