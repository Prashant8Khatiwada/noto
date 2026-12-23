<script lang="ts">
	// A published roadmap, read like an article: the story, the road, then every stop.
	import Markdown from '#lib/components/items/Markdown.svelte';
	import RoadMap from '#lib/components/roadmap/RoadMap.svelte';
	import type { RoadPage } from '#lib/published.js';
	import { dayLabel, type Day } from '#lib/utils/day.js';

	type Props = { page: RoadPage; filesBase?: string; today: Day };
	let { page, filesBase = '/files/', today }: Props = $props();

	const stops = $derived(
		page.stops.map((s, i) => ({
			id: `stop-${i + 1}`,
			body: s.phase ? `${s.phase}: ${s.title}` : s.title,
			day: s.day,
			done: false,
			steps: s.steps.map((_, k) => ({ id: `${i}-${k}`, done: false })),
			place: i,
			closed: null
		}))
	);
	const go = (id: string) =>
		document.getElementById(id)?.scrollIntoView({
			behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
		});
</script>

<article class="mx-auto max-w-5xl">
	<header class="mx-auto max-w-2xl">
		<h1 class="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-[2.5rem]">
			{page.title}
		</h1>
		<p class="mt-4 text-muted-foreground">
			A roadmap by <span class="text-foreground">{page.author}</span>, in {page.stops.length}
			{page.stops.length === 1 ? 'stop' : 'stops'}
		</p>
		{#if page.intro}
			<Markdown
				text={page.intro}
				{filesBase}
				plainTags
				class="mt-8 gap-4 text-[17px] leading-8 text-pretty"
			/>
		{/if}
	</header>

	<div class="mt-16 mb-20">
		<RoadMap {stops} goal={page.title} {today} plan onselect={go} />
	</div>

	<ol class="mx-auto grid max-w-2xl gap-14">
		{#each page.stops as s, i (i)}
			<li id="stop-{i + 1}" class="scroll-mt-32">
				<p class="font-hand text-lg leading-6 text-primary">
					{[s.phase || `Stop ${i + 1}`, s.day && dayLabel(s.day, today)].filter(Boolean).join(', ')}
				</p>
				<h2 class="mt-1 text-xl leading-7 font-semibold tracking-tight text-pretty">{s.title}</h2>
				{#if s.note}
					<Markdown
						text={s.note}
						{filesBase}
						plainTags
						class="mt-3 gap-3 text-base leading-7 text-pretty"
					/>
				{/if}
				{#if s.steps.length}
					<ul class="mt-4 grid gap-2 text-muted-foreground">
						{#each s.steps as step, k (k)}
							<li class="flex gap-3 leading-7">
								<span class="mt-3.5 h-px w-3 shrink-0 bg-muted-foreground/70" aria-hidden="true"
								></span>
								<Markdown text={step} {filesBase} plainTags class="min-w-0" />
							</li>
						{/each}
					</ul>
				{/if}
				{#if s.links.length}
					<ul class="mt-4 flex flex-wrap gap-x-6 gap-y-2">
						{#each s.links as l (l.url)}
							<li class="min-w-0">
								<!-- eslint-disable svelte/no-navigation-without-resolve -- another site -->
								<a
									href={l.url}
									target="_blank"
									rel="noopener noreferrer nofollow ugc"
									class="break-words text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary"
								>
									{l.label}
								</a>
								<!-- eslint-enable svelte/no-navigation-without-resolve -->
							</li>
						{/each}
					</ul>
				{/if}
			</li>
		{/each}
	</ol>

	{#if page.decisions.length}
		<section class="mx-auto mt-20 max-w-2xl">
			<h2 class="text-2xl font-semibold tracking-tight">What I decided, and why</h2>
			<div class="mt-6 grid gap-8">
				{#each page.decisions as d, i (i)}
					<div>
						<h3 class="text-lg font-semibold">{d.title}</h3>
						<Markdown text={d.decision} {filesBase} plainTags class="mt-2 leading-7" />
						<Markdown
							text={d.reasoning}
							{filesBase}
							plainTags
							class="mt-2 leading-7 text-muted-foreground"
						/>
					</div>
				{/each}
			</div>
		</section>
	{/if}
	{#if page.notes.length}
		<section class="mx-auto mt-20 max-w-2xl">
			<h2 class="text-2xl font-semibold tracking-tight">Worth keeping</h2>
			<div class="mt-6 grid gap-8">
				{#each page.notes as n, i (i)}
					<Markdown text={n} {filesBase} plainTags class="leading-7" />
				{/each}
			</div>
		</section>
	{/if}
</article>
