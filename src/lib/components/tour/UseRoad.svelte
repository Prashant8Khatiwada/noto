<script lang="ts">
	// One use of Sketchroad, walked stop by stop. What was ticked stays in this browser.
	import { onMount, untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import RoadMap from '#lib/components/roadmap/RoadMap.svelte';
	import SpineEnd from '#lib/components/share/SpineEnd.svelte';
	import SpineStop from '#lib/components/share/SpineStop.svelte';
	import { readerTicks } from '#lib/components/share/ticks.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { Stop } from '#lib/roadmap.js';
	import { TOURS, type Tour } from '#lib/tour.js';
	import type { Day } from '#lib/utils/day.js';

	type Props = { tour: Tour; path: string; today: Day; signedIn?: boolean };
	let { tour, path, today, signedIn = false }: Props = $props();

	const ticks = readerTicks(untrack(() => `tour:${tour.id}`));
	onMount(() => ticks.load());
	const key = (i: number) => `s${i + 1}`;
	const stops = $derived<Stop[]>(
		tour.stops.map((s, place) => ({
			id: `stop-${place + 1}`,
			body: s.title,
			icon: s.icon,
			day: null,
			done: ticks.done.has(key(place)),
			steps: [],
			place,
			closed: null
		}))
	);
	const now = $derived(stops.findIndex((s) => !s.done));
	const next = $derived(TOURS[(TOURS.findIndex((t) => t.id === tour.id) + 1) % TOURS.length]);
	const go = (id: string) =>
		document.getElementById(id)?.scrollIntoView({
			behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
		});
</script>

<svelte:head><title>{tour.name}: how to use Sketchroad</title></svelte:head>

<!-- eslint-disable svelte/no-navigation-without-resolve -- the page's own path -->
<article class="mx-auto max-w-6xl">
	<header class="max-w-3xl">
		<p class="font-hand text-xl leading-7 text-primary">
			<a href={path} class="hover:underline">How to use Sketchroad</a>
		</p>
		<h1 class="mt-1 text-4xl leading-tight font-semibold tracking-tight text-balance">
			{tour.name}
		</h1>
		<p class="mt-5 text-lg leading-8 text-pretty text-muted-foreground">{tour.intro}</p>
	</header>
	<div class="mt-12 mb-14">
		<RoadMap {stops} goal={tour.goal} {today} onselect={go} />
	</div>
	<ol>
		{#each tour.stops as s, i (s.title)}
			<SpineStop
				id="stop-{i + 1}"
				number={i + 1}
				done={stops[i].done}
				now={i === now}
				label={s.title}
				ontick={() => ticks.set([key(i)], !stops[i].done)}
			>
				<div
					class="grid grid-cols-1 items-start gap-x-14 gap-y-7 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]"
				>
					<div>
						<h2 class="pt-1.5 text-2xl leading-8 font-semibold tracking-tight text-balance">
							{s.title}
						</h2>
						<div class="mt-3 grid gap-3 text-[17px] leading-8 text-pretty text-muted-foreground">
							{#each s.text as p (p)}<p>{p}</p>{/each}
						</div>
						{#if s.go && signedIn}
							<Button variant="outline" class="mt-5" data-tour-go href={s.go.path}>
								{s.go.label}
								<ArrowRight />
							</Button>
						{/if}
					</div>
					{#if s.picture}
						{#each ['', '-dark'] as theme (theme)}
							<img
								src="/tour/{s.picture.name}{theme}.webp"
								alt={s.picture.alt}
								width="1200"
								height="750"
								loading="lazy"
								class="h-auto w-full rounded-xl border {theme
									? 'hidden dark:block'
									: 'dark:hidden'}"
							/>
						{/each}
					{/if}
				</div>
			</SpineStop>
		{/each}
	</ol>
	<SpineEnd goal={tour.goal} arrived={now < 0} />
	<div class="flex flex-wrap items-center gap-2 pt-5 pl-16 sm:pl-20">
		{#if !signedIn}
			<Button size="lg" href={resolve('/(auth)/register')}>Draw your first road</Button>
		{/if}
		<Button size="lg" variant={signedIn ? 'outline' : 'ghost'} href="{path}/{next.id}">
			Next: {next.name}
			<ArrowRight />
		</Button>
	</div>
</article>
