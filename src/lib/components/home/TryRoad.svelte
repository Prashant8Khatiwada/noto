<script lang="ts">
	// The front page's road: an example until somebody writes where they want to go.
	// Then it's theirs, line by line, and waits in the editor once they have an account.
	import { onMount } from 'svelte';
	import CornerDownLeft from '@lucide/svelte/icons/corner-down-left';
	import { resolve } from '$app/paths';
	import RoadMap from '#lib/components/roadmap/RoadMap.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { draftOf, drawIcon, newStop, type DraftStop } from '#lib/road-draft.js';
	import { ROAD_STARTS } from '#lib/road-starts.js';
	import type { Stop } from '#lib/roadmap.js';
	import { forgetTried, keepTried, triedRoad, triedStops } from '#lib/tried-road.js';
	import { MAX_STOPS } from '#lib/schemas/roadmap.js';
	import type { Day } from '#lib/utils/day.js';

	let { today }: { today: Day } = $props();

	const EXAMPLE = {
		goal: 'Run a half marathon',
		stops: [
			['Good shoes', 'health'],
			['Run 5 km', ''],
			['Run 10 km', ''],
			['Sign up for a race', 'write'],
			['A long run every Sunday', ''],
			['Race day', 'trophy']
		]
	};
	const example: Stop[] = EXAMPLE.stops.map(([body, icon], place) => ({
		id: `example-${place}`,
		body,
		icon,
		place,
		day: null,
		done: false,
		steps: [],
		closed: null
	}));

	let goal = $state('');
	let stops = $state<DraftStop[]>([]);
	let text = $state('');
	/** stops reached, just to try it */
	let walked = $state(2);
	const mine = $derived(!!goal || stops.length > 0);

	onMount(() => {
		const before = triedRoad();
		if (!before) return;
		goal = before.goal;
		stops = triedStops(before);
		walked = 0;
	});

	const shown = $derived<Stop[]>(
		(mine
			? (stops.length ? stops : [newStop()]).map((s, place) => ({
					id: s.key,
					body: s.title,
					label: s.label,
					icon: s.icon,
					place,
					day: null,
					done: false,
					steps: s.parts
						.filter((p) => p.level === 1 && p.kind !== 'LINK')
						.map((p) => ({ id: p.key, done: false, name: p.title })),
					closed: null
				}))
			: example
		).map((s, i) =>
			i < walked
				? { ...s, done: true, closed: i, steps: s.steps.map((x) => ({ ...x, done: true })) }
				: s
		)
	);
	const ask = $derived(
		!goal
			? stops.length
				? 'And where does it lead?'
				: 'Where do you want to go?'
			: stops.length
				? 'And then?'
				: 'What comes first?'
	);
	const full = $derived(!!goal && stops.length >= MAX_STOPS);

	function changed() {
		if (stops.length) keepTried({ goal, stops: $state.snapshot(stops) });
		else forgetTried();
	}
	function add(line: string) {
		const words = line.trim();
		if (!words) return;
		if (!mine) walked = 0;
		if (!goal) goal = words.slice(0, 120);
		else if (!full) {
			const stop = newStop({ title: words.slice(0, 200) });
			drawIcon(stop);
			stops.push(stop);
		}
		text = '';
		changed();
	}
	/** A plan from somewhere else: its lines are the stops. */
	function paste(e: ClipboardEvent) {
		const pasted = e.clipboardData?.getData('text/plain') ?? '';
		if (!pasted.trim().includes('\n')) return;
		const found = draftOf(pasted.slice(0, 50_000)).filter((s) => s.title.trim());
		if (!found.length) return;
		e.preventDefault();
		if (!mine) walked = 0;
		for (const s of found.slice(0, MAX_STOPS - stops.length))
			stops.push({
				...s,
				title: s.title.slice(0, 200),
				parts: s.parts.slice(0, 100).map((p) => ({ ...p, title: p.title.slice(0, 200) }))
			});
		changed();
	}
	function begin(start: string) {
		const s = ROAD_STARTS[start];
		goal = s.example;
		stops = s.stops();
		walked = 0;
		changed();
	}
	function back() {
		if (stops.length) stops.pop();
		else goal = '';
		walked = Math.min(walked, stops.length);
		changed();
	}
	function over() {
		goal = text = '';
		stops = [];
		walked = 2;
		changed();
	}
	const walk = (id: string) => {
		if (mine && !stops.length) return;
		const at = shown.findIndex((s) => s.id === id);
		walked = walked === at + 1 ? at : at + 1;
	};
	const keep = `${resolve('/(auth)/register')}?next=${encodeURIComponent(`${resolve('/(app)/roadmap/new')}?start=mine`)}`;
</script>

<form
	class="max-w-2xl"
	onsubmit={(e) => {
		e.preventDefault();
		add(text);
	}}
>
	<div
		class="flex items-center gap-2 border-b-2 border-foreground/70 transition-colors focus-within:border-primary"
	>
		<input
			bind:value={text}
			onpaste={paste}
			maxlength={goal ? 200 : 120}
			disabled={full}
			placeholder={full ? 'This road is full' : ask}
			aria-label={ask}
			autocomplete="off"
			enterkeyhint="enter"
			class="h-14 min-w-0 flex-1 bg-transparent font-hand text-2xl outline-none placeholder:text-muted-foreground"
		/>
		<Button type="submit" variant="ghost" size="icon" aria-label="Put it on the road">
			<CornerDownLeft />
		</Button>
	</div>
	<div
		class="mt-3 flex min-h-9 flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground"
	>
		{#if mine}
			<span>Enter puts it on the road.</span>
			<button
				type="button"
				onclick={back}
				class="rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
			>
				Take the last one back
			</button>
			<button
				type="button"
				onclick={over}
				class="rounded-sm underline underline-offset-4 outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
			>
				Start over
			</button>
		{:else}
			<span>Write it, or paste a whole plan. Or begin with:</span>
			{#each ['learn', 'trip', 'make'] as start (start)}
				<button
					type="button"
					onclick={() => begin(start)}
					class="rounded-sm text-foreground underline underline-offset-4 outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
				>
					{ROAD_STARTS[start].name}
				</button>
			{/each}
		{/if}
	</div>
</form>

<div class="mt-10" data-testid="try-road">
	<RoadMap
		stops={shown}
		goal={mine ? goal || 'Where it leads' : EXAMPLE.goal}
		{today}
		onselect={walk}
	/>
</div>
<div class="mt-6 flex min-h-10 flex-wrap items-center gap-x-5 gap-y-3">
	{#if stops.length}
		<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved above -->
		<Button size="lg" href={keep}>Keep this road</Button>
		<p class="text-sm text-muted-foreground">
			It’s waiting for you once you have an account. That’s free.
		</p>
	{:else if !mine}
		<p class="text-sm text-muted-foreground">
			An example. Click a stop to walk there; write above to draw your own.
		</p>
	{/if}
</div>
