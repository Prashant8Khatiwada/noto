<script lang="ts">
	// A plan drawn by hand. What's ahead is in pencil: a dashed line, thin rings.
	// What's done is gone over in ink. The road begins at the first stop. Short strokes
	// across the line after a stop are its steps, inked one by one as they're ticked.
	import { onMount, untrack, type Snippet } from 'svelte';
	import RoadmapIcon from '#lib/components/app/icons/RoadmapIcon.svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import Tally from '@lucide/svelte/icons/tally-1';
	import { cubicInOut, cubicOut } from 'svelte/easing';
	import { prefersReducedMotion, Spring, Tween } from 'svelte/motion';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import {
		bend,
		freeze,
		layRoad,
		lengthAt,
		morph,
		ring,
		shaky,
		stopName,
		trace,
		type Drawn,
		type Road,
		type Stop
	} from '#lib/roadmap.js';
	import { isRoadIcon } from '#lib/road-icons.js';
	import { cn } from '#lib/utils.js';
	import { dayLabel, type Day } from '#lib/utils/day.js';
	import PersonMark from './PersonMark.svelte';
	import RoadIcon from './RoadIcon.svelte';

	type Props = {
		/** in order: see inOrder() */
		stops: Stop[];
		goal: string;
		today: Day;
		selected?: string | null;
		onselect?: (id: string) => void;
		/** only the way, nobody walking it: no "you're here" (published roadmaps) */
		plan?: boolean;
		/** who else is on it; `at` is how many stops they've got to */
		people?: { id: string; name: string; at: number; me: boolean }[];
		/** the road draws itself when the page opens */
		intro?: boolean;
		/** Drawing it: names are written in place, rings are pulled, the line takes new stops. */
		edit?: {
			name: Snippet<[number]>;
			insert: (at: number) => void;
			move: (from: number, to: number) => void;
			/** a new step in this stop */
			addStep: (at: number) => void;
			openStep: (at: number, step: string) => void;
		};
	};
	let {
		stops,
		goal,
		today,
		selected = null,
		onselect,
		plan = false,
		people = [],
		intro = false,
		edit
	}: Props = $props();

	let width = $state(0);
	const laid = $derived(layRoad(stops.length + 1, width || 1080));

	// ---- in motion: a changed road goes over into its new shape, a pulled ring bends it
	const ids = $derived(stops.map((s) => s.id));
	let from = $state.raw<Drawn | null>(null);
	const going = new Tween(1, { duration: 380, easing: cubicOut });
	let was: { laid: Road; ids: string[]; width: number } | null = null;
	$effect.pre(() => {
		const now = { laid, ids, width };
		untrack(() => {
			const before = was;
			was = now;
			if (!before || before.ids.join() === now.ids.join()) return;
			const still = !edit || before.width !== now.width || prefersReducedMotion.current;
			if (!still) {
				const shape =
					from && going.current < 1
						? morph(from, before.laid, before.ids, going.current)
						: before.laid.pointAt;
				from = freeze(shape, before.laid, before.ids);
				void going.set(0, { duration: 0 });
			}
			void going.set(1, still ? { duration: 0 } : undefined);
		});
	});
	const base = $derived(
		from && going.current < 1 ? morph(from, laid, ids, going.current) : laid.pointAt
	);
	let pull = $state.raw<{ id: string; x: number; y: number } | null>(null);
	const give = new Spring(0, { stiffness: 0.16, damping: 0.32 });
	const pointAt = $derived.by(() => {
		const at = pull ? ids.indexOf(pull.id) : -1;
		return pull && at >= 0 ? bend(base, laid, at, pull, give.current) : base;
	});
	const road = $derived.by<Road>(() => {
		if (pointAt === laid.pointAt) return laid;
		const placed = laid.stops.map((s) => ({ at: s.at, ...pointAt(s.at) }));
		return { ...laid, pointAt, stops: placed, d: trace(pointAt, laid.length) };
	});

	// svelte-ignore state_referenced_locally
	let opening = $state(intro);
	onMount(() => {
		const done = setTimeout(() => (opening = false), 1700);
		return () => clearTimeout(done);
	});
	/** When the pencil gets to a place on the road. */
	const reached = (at: number) =>
		opening ? `animation-delay:${Math.round((at / laid.length) * 1000)}ms` : '';
	const here = $derived(plan ? -1 : stops.findIndex((s) => !s.done));
	const arrived = $derived(!plan && here < 0 && stops.length > 0);
	const target = $derived.by(() => {
		if (plan || !stops.length) return 0;
		if (arrived) return road.length;
		// as far as the mark of the last step that's done
		const steps = stops[here].steps.filter((x) => x.done).length;
		return steps ? between(here, steps - 1) : road.stops[here].at;
	});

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
	// "you're here" goes above the ring while you're at one
	const lift = $derived(
		Math.max(0, 14 - 0.4 * Math.min(...road.stops.map((s) => Math.abs(s.at - walk.current))))
	);

	// ---- the others: above the line where they are, side by side if it's the same place
	const others = $derived.by(() => {
		const placed: { x: number; y: number }[] = [];
		const me = !plan && !road.upright && stops.length ? road.pointAt(target) : null;
		return people
			.filter((p) => !p.me)
			.map((p) => {
				const there = p.at >= stops.length;
				const { x, y } = road.pointAt(there ? road.length : lengthAt(road, p.at));
				const near = (q: { x: number; y: number }) => Math.hypot(q.x - x, q.y - y) < 40;
				const beside = placed.filter(near).length;
				placed.push({ x, y });
				// on a phone beside the line, and at a stop just under it: its name is there
				if (road.upright && !there)
					return { ...p, x: x + 28 + beside * 24, y: y + (p.at % 1 === 0 ? 36 : 0) };
				// "you're here" is written there
				const past = me && near(me) && !arrived ? 72 : 0;
				return { ...p, x: x + past + beside * 24, y: y - (there ? 66 : 42) };
			});
	});

	/** While drawing, there's always room for another stop before the flag. */
	const beyondAt = $derived.by(() => {
		const [a, b] = [road.stops[stops.length - 1]?.at ?? 0, road.stops[stops.length].at];
		return b - (road.upright ? 62 : (b - a) * 0.3);
	});
	/** Where step k of stop i is, after it; while drawing there's a place left for one more. */
	function between(i: number, k: number) {
		// clear of the rings at both ends, and of the flag
		const from = road.stops[i].at + 30;
		const end = i === stops.length - 1;
		const to = end && edit ? beyondAt - 26 : road.stops[i + 1].at - (end && road.upright ? 50 : 30);
		return from + ((to - from) * (k + 1)) / (stops[i].steps.length + (edit ? 2 : 1));
	}
	const strokes = $derived(
		stops.flatMap((s, i) => {
			return s.steps.map((step, k) => {
				const at = between(i, k);
				const p = road.pointAt(at);
				const q = road.pointAt(at + 3);
				const a = Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2 + shaky(i * 31 + k) * 0.28;
				const l = 7 + shaky(i * 17 + k) * 1.5;
				return {
					id: step.id,
					name: step.name,
					stop: i,
					at,
					x: p.x,
					y: p.y,
					done: step.done || s.done,
					d: `M${p.x - Math.cos(a) * l} ${p.y - Math.sin(a) * l}L${p.x + Math.cos(a) * l} ${p.y + Math.sin(a) * l}`
				};
			});
		})
	);
	const last = $derived(road.stops[stops.length]);

	// ---- drawing: after every stop there's room for a step of it, or for another stop
	const gaps = $derived(
		edit ? stops.map((s, i) => ({ after: i, ...road.pointAt(between(i, s.steps.length)) })) : []
	);
	const beyond = $derived(road.pointAt(beyondAt));
	let map = $state<HTMLElement>();
	let held = $state<string | null>(null);
	/** Pull a ring to another place on the road; a click only opens it. */
	function grab(e: PointerEvent, id: string) {
		if (!edit || e.button !== 0) return;
		const begin = { x: e.clientX, y: e.clientY };
		const stop = new AbortController();
		const onmove = (m: PointerEvent) => {
			if (!held && Math.hypot(m.clientX - begin.x, m.clientY - begin.y) < 8) return;
			held = id;
			const box = map?.getBoundingClientRect();
			const from = stops.findIndex((s) => s.id === id);
			if (!box || from < 0) return;
			pull = { id, x: m.clientX - box.left, y: m.clientY - box.top };
			void give.set(1, { instant: true });
			const { x, y } = pull;
			// the places where the stops belong, not where a pulled line happens to be
			const away = (i: number) => Math.hypot(x - laid.stops[i].x, y - laid.stops[i].y);
			let to = from;
			for (let i = 0; i < stops.length; i++) if (away(i) < away(to)) to = i;
			// clearly nearer to the other place, so it doesn't jump back and forth
			if (to !== from && away(to) < away(from) * 0.7) edit.move(from, to);
		};
		const letGo = () => {
			stop.abort();
			held = null;
			// the line springs back
			const gone = pull;
			void give.set(0, { instant: prefersReducedMotion.current }).then(() => {
				if (pull === gone) pull = null;
			});
		};
		window.addEventListener('pointermove', onmove, { signal: stop.signal });
		window.addEventListener('pointerup', letGo, { signal: stop.signal });
		window.addEventListener('pointercancel', letGo, { signal: stop.signal });
	}
</script>

<div
	bind:this={map}
	bind:clientWidth={width}
	class={cn(
		'relative w-full',
		edit && 'transition-[height] duration-300 motion-reduce:transition-none',
		held && 'select-none'
	)}
	style="height:{road.height}px"
>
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
			class="stroke-muted-foreground/60 dark:stroke-muted-foreground/90"
			stroke-width="1.75"
			stroke-dasharray="9 8 13 7 7 9 11 8"
			mask={opening ? 'url(#pencil-line)' : undefined}
		/>
		{#if opening}
			<!-- the line shows as far as the pencil has got -->
			<mask
				id="pencil-line"
				maskUnits="userSpaceOnUse"
				x="-40"
				y="-40"
				width={(width || 1080) + 80}
				height={road.height + 80}
			>
				<path
					d={laid.d}
					stroke="white"
					stroke-width="16"
					pathLength="1"
					class="pencil"
					style="animation-duration:1000ms;animation-timing-function:linear"
				/>
			</mask>
		{/if}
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
					s.done
						? 'stroke-foreground'
						: 'stroke-muted-foreground/60 dark:stroke-muted-foreground/90',
					edit && 'appear'
				)}
				style={reached(s.at)}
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
			{@const now = edit ? s.id === selected : i === here}
			{@const doneSteps = s.steps.filter((x) => x.done).length}
			<li>
				<svelte:element
					this={onselect && !edit ? 'button' : 'div'}
					type={onselect && !edit ? 'button' : undefined}
					role={onselect && !edit ? undefined : 'group'}
					aria-pressed={onselect && !edit && !plan ? selected === s.id : undefined}
					onclick={onselect && !edit ? () => onselect(s.id) : undefined}
					class={cn(
						'group/stop absolute flex rounded-md outline-none',
						road.upright ? 'items-start gap-5 text-left' : 'flex-col items-center text-center',
						held === s.id && 'z-1'
					)}
					style={road.upright
						? `left:${at.x - 22}px;top:${at.y - 22}px;width:${(width || 360) - 12}px`
						: `left:${at.x - (road.column - 56) / 2}px;top:${at.y - 22}px;width:${road.column - 56}px`}
				>
					<svelte:element
						this={edit ? 'button' : 'span'}
						type={edit ? 'button' : undefined}
						role={edit ? undefined : 'presentation'}
						aria-label={edit ? `Open stop ${i + 1}: ${name.title || 'no name yet'}` : undefined}
						aria-pressed={edit ? selected === s.id : undefined}
						title={edit ? 'Open it, or drag it along the road' : undefined}
						onclick={edit ? () => onselect?.(s.id) : undefined}
						onpointerdown={edit ? (e: PointerEvent) => grab(e, s.id) : undefined}
						class={cn(
							edit && opening && 'appear',
							'relative grid size-11 shrink-0 place-items-center transition-transform group-hover/stop:scale-108',
							edit &&
								'cursor-grab touch-none rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50 active:cursor-grabbing',
							held === s.id && 'scale-120'
						)}
						style={edit && reached(at.at)}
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
										: 'stroke-muted-foreground/70 dark:stroke-muted-foreground'}
								stroke-width={now || s.done ? 2.25 : 1.4}
								pathLength={edit ? 1 : undefined}
								class:pencil={edit}
								style={reached(at.at)}
							/>
							{#if now}<path
									d={ring(i * 7 + 11, 18.5)}
									pathLength="1"
									class:pencil={edit}
									style={reached(at.at)}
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
							{#key s.icon}
								<span
									style={edit && reached(at.at + 60)}
									class={cn(
										edit && 'appear',
										'relative font-hand text-lg leading-none',
										!isRoadIcon(s.icon) && 'translate-y-0.5',
										now ? 'text-primary' : 'text-muted-foreground'
									)}
								>
									{#if isRoadIcon(s.icon)}<RoadIcon name={s.icon} />{:else}{i + 1}{/if}
								</span>
							{/key}
						{/if}
					</svelte:element>
					<svelte:element
						this={edit ? 'div' : 'span'}
						style={edit && reached(at.at)}
						class={cn(
							'min-w-0',
							edit && 'appear',
							road.upright ? 'flex-1 pt-1 pr-3' : 'mt-1.5 w-full'
						)}
					>
						{#if s.day || s.label || name.phase}
							<span
								class={cn(
									'block font-hand text-[15px] leading-5',
									now ? 'text-primary' : 'text-muted-foreground'
								)}
							>
								{[s.label || name.phase, s.day && !s.done && dayLabel(s.day, today)]
									.filter(Boolean)
									.join(', ')}
							</span>
						{/if}
						{#if edit}
							{@render edit.name(i)}
						{:else}<span
								class={cn(
									'mt-0.5 line-clamp-3 text-sm leading-5 text-pretty underline-offset-4 group-hover/stop:underline',
									now ? 'font-medium' : 'text-foreground/80',
									s.done && 'text-muted-foreground'
								)}
							>
								{name.title}
							</span>{/if}
						{#if edit && s.steps.length}
							<span class="mt-0.5 block text-xs text-muted-foreground">
								{s.steps.length}
								{s.steps.length === 1 ? 'step' : 'steps'}
							</span>
						{:else if s.steps.length && !s.done && (now || doneSteps)}
							<span class="mt-1 block text-xs text-muted-foreground">
								{doneSteps} of {s.steps.length}
								{s.steps.length === 1 ? 'step' : 'steps'}
							</span>
						{/if}
					</svelte:element>
				</svelte:element>
			</li>
		{/each}
		{#if edit}
			{#each strokes as k (k.id)}
				<li class="absolute" style="left:{k.x - 9}px;top:{k.y - 13}px">
					<button
						type="button"
						title={k.name || 'A step without a name'}
						aria-label="Open step: {k.name || 'no name yet'}"
						onclick={() => edit.openStep(k.stop, k.id)}
						class="block h-6.5 w-4.5 rounded-sm outline-none hover:bg-primary/15 focus-visible:ring-3 focus-visible:ring-ring/50"
					></button>
				</li>
			{/each}
			{#each gaps as g (g.after)}
				{@const stop = stopName(stops[g.after].body).title || `stop ${g.after + 1}`}
				<li
					class="appear absolute"
					style="left:{g.x - 14}px;top:{g.y - 14}px;{opening ? 'animation-delay:1000ms' : ''}"
				>
					<DropdownMenu.Root>
						<DropdownMenu.Trigger>
							{#snippet child({ props }: { props: Record<string, unknown> })}
								<button
									{...props}
									type="button"
									aria-label="Add after stop {g.after + 1}"
									title="Add a step or a stop here"
									class="group/gap grid size-7 place-items-center rounded-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
								>
									<span
										class="grid size-4.5 place-items-center rounded-full border border-muted-foreground/50 bg-background text-muted-foreground transition-all group-hover/gap:size-6 group-hover/gap:border-primary group-hover/gap:text-primary group-aria-expanded/gap:size-6 group-aria-expanded/gap:border-primary group-aria-expanded/gap:text-primary"
									>
										<Plus class="size-3" />
									</span>
								</button>
							{/snippet}
						</DropdownMenu.Trigger>
						<DropdownMenu.Content
							align="center"
							class="w-72"
							onCloseAutoFocus={(e: Event) => e.preventDefault()}
						>
							<DropdownMenu.Item onSelect={() => edit.addStep(g.after)}>
								<Tally />
								<span class="min-w-0">
									<span class="block">A step</span>
									<span class="block truncate text-xs text-muted-foreground">
										A small mark, in {stop}
									</span>
								</span>
							</DropdownMenu.Item>
							<DropdownMenu.Item onSelect={() => edit.insert(g.after + 1)}>
								<RoadmapIcon />
								<span class="min-w-0">
									<span class="block">A stop</span>
									<span class="block truncate text-xs text-muted-foreground">
										A new ring after {stop}
									</span>
								</span>
							</DropdownMenu.Item>
						</DropdownMenu.Content>
					</DropdownMenu.Root>
				</li>
			{/each}
			<li
				class="appear absolute"
				style="left:{beyond.x - 16}px;top:{beyond.y - 16}px;{opening
					? 'animation-delay:1000ms'
					: ''}"
			>
				<button
					type="button"
					aria-label="Add a stop"
					title="Add a stop"
					onclick={() => edit.insert(stops.length)}
					class="grid size-8 place-items-center rounded-full border border-muted-foreground/60 bg-background text-muted-foreground outline-none hover:border-primary hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
				>
					<Plus class="size-4" />
				</button>
			</li>
		{/if}
		<!-- where it all leads -->
		<li
			class={cn(
				'absolute flex',
				// the + before it is under its box
				edit && 'pointer-events-none',
				road.upright ? 'items-start gap-4' : 'flex-col items-center text-center'
			)}
			style={road.upright
				? `left:${last.x - 10}px;top:${last.y - 40}px;width:${(width || 360) - 24}px`
				: `left:${last.x - (road.column - 30) / 2}px;top:${last.y - 44}px;width:${road.column - 30}px`}
		>
			<svg
				viewBox="0 0 44 50"
				class={cn(
					'h-12.5 w-11 shrink-0 overflow-visible',
					arrived ? 'text-success' : 'text-foreground'
				)}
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
					class="fill-road"
				/>
				<path d="M4 47.4C8 45.8 13 48.4 18 46.6" />
				{#if arrived}
					{#each ['M20 -4C20.4 -7 20 -9 20.6 -12', 'M33 -3C35 -5.4 36 -7 38.4 -9', 'M44 5C46.6 4 48.4 4.2 51 3', 'M45 17C47.4 17.6 49 19 51.4 19.4', 'M5 -2C3.4 -4.4 2.4 -6 0.4 -8'] as d, i (d)}
						<path
							{d}
							pathLength="1"
							class="pencil overflow-visible"
							style="animation-delay:{900 + i * 90}ms"
						/>
					{/each}
				{/if}
			</svg>
			<span class={cn('min-w-0', road.upright ? 'flex-1 pt-3' : 'mt-1 w-full')}>
				<span class="line-clamp-4 font-hand text-lg leading-6 text-pretty">{goal}</span>
				{#if arrived}<span class="block text-sm text-success">You got there</span>{/if}
			</span>
		</li>
	</ol>

	{#each others as p (p.id)}
		<span
			class="absolute top-0 left-0 transition-transform duration-1000 ease-in-out motion-reduce:transition-none"
			style="transform:translate({p.x - 14}px,{p.y - 14}px)"
			title={p.name}
		>
			<PersonMark name={p.name} />
			<span class="sr-only">{p.name} is here</span>
		</span>
	{/each}

	{#if stops.length && !plan && !edit && !arrived && !road.upright}
		<div
			class="pointer-events-none absolute font-hand text-[15px] whitespace-nowrap text-primary"
			style="transform:translate({Math.max(4, pen.x - 34)}px,{pen.y - 58 - lift}px)"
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
