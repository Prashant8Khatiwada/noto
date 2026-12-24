<script lang="ts">
	// A plan drawn by hand. What's ahead is in pencil: a dashed line, thin rings.
	// What's done is gone over in ink. Short strokes across the line are a stop's
	// steps, inked one by one as they're ticked.
	import { onMount } from 'svelte';
	import { cubicInOut } from 'svelte/easing';
	import { prefersReducedMotion, Tween } from 'svelte/motion';
	import { layRoad, lengthAt, progress, ring, shaky, stopName, type Stop } from '#lib/roadmap.js';
	import { cn } from '#lib/utils.js';
	import { dayLabel, type Day } from '#lib/utils/day.js';

	type Props = {
		/** in order: see inOrder() */
		stops: Stop[];
		goal: string;
		today: Day;
		selected?: string | null;
		onselect?: (id: string) => void;
		/** only the way, nobody walking it: no "you're here" (published roadmaps) */
		plan?: boolean;
	};
	let { stops, goal, today, selected = null, onselect, plan = false }: Props = $props();

	let width = $state(0);
	const road = $derived(layRoad(stops.length + 1, width || 1080));
	const here = $derived(plan ? -1 : stops.findIndex((s) => !s.done));
	const arrived = $derived(!plan && here < 0 && stops.length > 0);
	const target = $derived(plan ? 0 : arrived ? road.length : lengthAt(road, progress(stops)));

	const walk = new Tween(0, { duration: 1100, easing: cubicInOut });
	let shown = false;
	onMount(() => {
		shown = true;
	});
	$effect(() => {
		// a resize redraws the road, so the ink jumps with it; progress is drawn
		void walk.set(target, {
			duration: prefersReducedMotion.current || !shown ? 0 : 1100
		});
	});
	const pen = $derived(road.pointAt(walk.current));

	const strokes = $derived(
		stops.flatMap((s, i) => {
			const from = i ? road.stops[i - 1].at : 0;
			const gap = road.stops[i].at - from;
			return s.steps.map((step, k) => {
				// clear of the rings at both ends
				const lead = i ? 30 : 0;
				const at = from + lead + ((gap - 30 - lead) * (k + 1)) / (s.steps.length + 1);
				const p = road.pointAt(at);
				const q = road.pointAt(at + 3);
				const a = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2 + shaky(i * 31 + k) * 0.28;
				const l = 7 + shaky(i * 17 + k) * 1.5;
				return {
					id: step.id,
					done: step.done || s.done,
					d: `M${p.x - Math.cos(a) * l} ${p.y - Math.sin(a) * l}L${p.x + Math.cos(a) * l} ${p.y + Math.sin(a) * l}`
				};
			});
		})
	);
	const last = $derived(road.stops[stops.length]);
</script>

<div bind:clientWidth={width} class="relative w-full" style="height:{road.height}px">
	<svg
		class="absolute inset-0 size-full overflow-visible"
		viewBox="0 0 {width || 1080} {road.height}"
		preserveAspectRatio="none"
		fill="none"
		stroke-linecap="round"
		stroke-linejoin="round"
		aria-hidden="true"
	>
		<path
			d={road.d}
			class="stroke-muted-foreground/60"
			stroke-width="1.75"
			stroke-dasharray="9 8 13 7 7 9 11 8"
		/>
		{#if walk.current > 1}
			<path
				d={road.d}
				class="stroke-foreground"
				stroke-width="3.25"
				stroke-dasharray="{walk.current} {road.length + 20}"
			/>
		{/if}
		{#each strokes as s (s.id)}
			<path
				d={s.d}
				class={cn(
					'transition-[stroke] duration-300',
					s.done ? 'stroke-foreground' : 'stroke-muted-foreground/60'
				)}
				stroke-width={s.done ? 2.5 : 1.5}
			/>
		{/each}
		{#if walk.current > 1 && !arrived}
			<circle cx={pen.x} cy={pen.y} r="4.5" class="fill-primary" />
		{/if}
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
					aria-pressed={onselect && !plan ? selected === s.id : undefined}
					onclick={onselect ? () => onselect(s.id) : undefined}
					class={cn(
						'group/stop absolute flex rounded-md outline-none',
						road.upright ? 'items-start gap-5 text-left' : 'flex-col items-center text-center'
					)}
					style={road.upright
						? `left:${at.x - 22}px;top:${at.y - 22}px;width:${(width || 360) - 12}px`
						: `left:${at.x - (road.column - 56) / 2}px;top:${at.y - 22}px;width:${road.column - 56}px`}
				>
					<span
						class="relative grid size-11 shrink-0 place-items-center transition-transform group-hover/stop:scale-108"
					>
						<svg
							viewBox="-22 -22 44 44"
							class="absolute inset-0 size-full overflow-visible"
							fill="none"
							stroke-linecap="round"
							stroke-linejoin="round"
							aria-hidden="true"
						>
							<!-- the page shows through a ring, the line doesn't -->
							<circle
								r="18"
								class={cn(
									'fill-background',
									selected === s.id && 'fill-secondary',
									'group-focus-visible/stop:stroke-ring'
								)}
								stroke-width="3"
							/>
							<path
								d={ring(i * 7 + 3, 17)}
								class={now
									? 'stroke-primary'
									: s.done
										? 'stroke-foreground'
										: 'stroke-muted-foreground/70'}
								stroke-width={now || s.done ? 2.25 : 1.4}
							/>
							{#if now}<path
									d={ring(i * 7 + 11, 18.5)}
									class="stroke-primary/70"
									stroke-width="1.4"
								/>{/if}
							{#if s.done}
								<path
									d="M{-8 + shaky(i)} 1L-2 {7 + shaky(i + 5)}L{11 + shaky(i + 9) * 2} -11"
									class="stroke-foreground"
									stroke-width="2.75"
								/>
							{/if}
						</svg>
						{#if !s.done}
							<span
								class={cn(
									'relative translate-y-0.5 font-hand text-lg leading-none',
									now ? 'text-primary' : 'text-muted-foreground'
								)}
							>
								{i + 1}
							</span>
						{/if}
					</span>
					<span class={cn('min-w-0', road.upright ? 'flex-1 pt-1 pr-3' : 'mt-1.5 w-full')}>
						{#if s.day || name.phase}
							<span
								class={cn(
									'block font-hand text-[15px] leading-5',
									now ? 'text-primary' : 'text-muted-foreground'
								)}
							>
								{[name.phase, s.day && !s.done && dayLabel(s.day, today)]
									.filter(Boolean)
									.join(', ')}
							</span>
						{/if}
						<span
							class={cn(
								'mt-0.5 line-clamp-3 text-sm leading-5 text-pretty underline-offset-4 group-hover/stop:underline',
								now ? 'font-medium' : 'text-foreground/80',
								s.done && 'text-muted-foreground'
							)}
						>
							{name.title}
						</span>
						{#if s.steps.length && !s.done && (now || doneSteps)}
							<span class="mt-1 block text-xs text-muted-foreground">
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
				road.upright ? 'items-start gap-4' : 'flex-col items-center text-center'
			)}
			style={road.upright
				? `left:${last.x - 10}px;top:${last.y - 40}px;width:${(width || 360) - 24}px`
				: `left:${last.x - (road.column - 30) / 2}px;top:${last.y - 44}px;width:${road.column - 30}px`}
		>
			<svg
				viewBox="0 0 44 50"
				class={cn('h-12.5 w-11 shrink-0', arrived ? 'text-success' : 'text-foreground')}
				fill="none"
				stroke="currentColor"
				stroke-width="2.25"
				stroke-linecap="round"
				stroke-linejoin="round"
				aria-hidden="true"
			>
				<path d="M10.5 47C10 33 9.6 18 10.4 4" />
				<path
					d="M10.6 5.5C17 2.5 22 9 28 7.4C32 6.4 35 5.6 38.5 6.6C36 10.5 34.6 13 34.8 15.4C35 18.4 37 20.6 38.8 23.4C33 24.6 29 22.6 24 24.2C19 25.8 15 23.4 10.3 25"
					fill={arrived ? 'currentColor' : 'none'}
					fill-opacity="0.25"
				/>
				<path d="M4 47.4C8 45.8 13 48.4 18 46.6" />
			</svg>
			<span class={cn('min-w-0', road.upright ? 'flex-1 pt-3' : 'mt-1 w-full')}>
				<span class="line-clamp-4 font-hand text-lg leading-6 text-pretty">{goal}</span>
				{#if arrived}<span class="block text-sm text-success">You got there</span>{/if}
			</span>
		</li>
	</ol>

	{#if stops.length && !plan && !arrived && !road.upright}
		<div
			class="pointer-events-none absolute font-hand text-[15px] whitespace-nowrap text-primary"
			style="transform:translate({Math.max(4, pen.x - 34)}px,{pen.y - 58}px)"
			aria-hidden="true"
		>
			you’re here
			<svg
				viewBox="0 0 24 30"
				class="absolute top-5 left-6 h-7 w-5"
				fill="none"
				stroke="currentColor"
				stroke-width="1.75"
				stroke-linecap="round"
				stroke-linejoin="round"
			>
				<path d="M16 2C19 9 16 17 10 24M9.4 17.4C9.8 20 9.9 22 9.8 24.6C12 23.6 14 23 16.4 23" />
			</svg>
		</div>
	{/if}
</div>
