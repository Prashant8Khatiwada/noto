<script lang="ts">
	// A published roadmap: the road on top, then the same road down the page with
	// everything on it. Readers tick as they go, and the road is inked behind them.
	import type { Snippet } from 'svelte';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import { questions } from '#lib/quiz.js';
	import { resolve } from '$app/paths';
	import { categoryLabel, readCategory } from '#lib/categories.js';
	import Markdown from '#lib/components/items/Markdown.svelte';
	import ReadOrVisit from '#lib/components/reader/ReadOrVisit.svelte';
	import LongText from '#lib/components/reader/LongText.svelte';
	import RoadMap from '#lib/components/roadmap/RoadMap.svelte';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { isOption, readerKeys, tickable, type ReadPage } from '#lib/published.js';
	import type { Stop } from '#lib/roadmap.js';
	import { cn } from '#lib/utils.js';
	import { dayLabel, type Day } from '#lib/utils/day.js';
	import OfficialMark from './OfficialMark.svelte';
	import SpineEnd from './SpineEnd.svelte';
	import SpineStop from './SpineStop.svelte';
	import type { ReaderTicks } from './ticks.svelte.js';

	type Props = {
		page: ReadPage;
		/** published by Sketchroad's own account */
		official?: boolean;
		filesBase?: string;
		today: Day;
		ticks: ReaderTicks;
		/** beside the stops: how far along, and what to do with it */
		aside: Snippet<[{ done: number; total: number }]>;
	};
	let { page, official = false, filesBase = '/files/', today, ticks, aside }: Props = $props();

	const keys = $derived(readerKeys(page));
	const isDone = (i: number) => tickable(keys[i]).every((k) => ticks.done.has(k));
	const stops = $derived<Stop[]>(
		page.stops.map((s, i) => ({
			id: `stop-${i + 1}`,
			body: s.title,
			label: s.phase,
			icon: s.icon,
			day: s.day,
			done: isDone(i),
			steps: keys[i].ticks.map((id) => ({ id, done: ticks.done.has(id) })),
			place: i,
			closed: null
		}))
	);
	const quizzes = $derived(page.stops.flatMap((s) => s.asks ?? []));
	const musts = $derived(quizzes.filter((q) => q.must).length);
	const now = $derived(stops.findIndex((s) => !s.done));
	const all = $derived(keys.flatMap(tickable));
	const count = $derived({
		done: all.filter((k) => ticks.done.has(k)).length,
		total: all.length
	});
	const go = (id: string) =>
		document.getElementById(id)?.scrollIntoView({
			behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
		});
</script>

<article class="mx-auto max-w-6xl" data-reading>
	<header class="max-w-3xl">
		<p class="font-hand text-xl leading-7 text-primary">
			A roadmap by {page.author}
			{#if official}<OfficialMark />{/if}{#if readCategory(page.category)}<a
					href="{resolve('/explore')}?about={page.category}"
					class="font-sans text-base text-muted-foreground hover:text-primary"
				>
					&nbsp;· {categoryLabel(page.category)}
				</a>{/if}
		</p>
		<h1
			class="mt-1 text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl sm:leading-14"
		>
			{page.title}
		</h1>
		{#if page.intro}
			<Markdown
				text={page.intro}
				{filesBase}
				plainTags
				class="mt-6 gap-4 text-lg leading-8 text-pretty text-muted-foreground"
			/>
		{/if}
		{#if quizzes.length}
			<p class="mt-6 flex items-center gap-2 text-muted-foreground">
				<ListChecks class="size-4 shrink-0" aria-hidden="true" />
				{quizzes.length === 1 ? 'One stop has a quiz' : `${quizzes.length} stops have a quiz`}{musts
					? `. ${musts === quizzes.length ? (musts === 1 ? 'It' : 'They') : musts} must be answered to go on, once it’s your own road.`
					: ', which can be skipped.'}
			</p>
		{/if}
	</header>

	<div class="mt-14 mb-16">
		<RoadMap {stops} goal={page.title} {today} onselect={go} />
	</div>

	<div class="grid items-start gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_19rem]">
		<div class="min-w-0">
			<ol>
				{#each page.stops as s, i (keys[i].key)}
					{@const done = stops[i].done}
					<SpineStop
						id="stop-{i + 1}"
						number={i + 1}
						{done}
						now={i === now}
						label={s.title}
						ontick={() => ticks.set(tickable(keys[i]), !done)}
					>
						{#if s.phase || s.day}
							<p class="font-hand text-lg leading-6 text-primary">
								{[s.phase, s.day && dayLabel(s.day, today)].filter(Boolean).join(', ')}
							</p>
						{/if}
						<h2
							class={cn(
								'text-2xl leading-8 font-semibold tracking-tight text-pretty',
								!s.phase && !s.day && 'pt-1.5',
								done && 'text-muted-foreground'
							)}
						>
							{s.title}
						</h2>
						{#if s.note}
							<LongText
								title={s.title}
								text={s.note}
								{filesBase}
								plainTags
								class="mt-3 gap-3 text-base leading-7 text-pretty"
							/>
						{/if}
						{#if s.steps.length}
							<ul class="mt-4 grid gap-1">
								{#each s.steps as step, k (keys[i].steps[k])}
									{@const key = keys[i].steps[k]}
									{@const on = ticks.done.has(key)}
									{@const more = s.more?.[k]}
									<li class={cn('flex items-start gap-3 leading-7', more?.level === 2 && 'pl-7')}>
										{#if isOption(s, k)}
											<span class="mt-3 size-1.5 shrink-0 rounded-full bg-muted-foreground/50"
											></span>
										{:else}
											<Checkbox
												class="mt-1.5"
												checked={on}
												onCheckedChange={(v) => ticks.set([key], v === true)}
												aria-label={step}
											/>
										{/if}
										<div class={cn('min-w-0', on && 'text-muted-foreground')}>
											<Markdown text={step} {filesBase} plainTags />
											{#if more?.kind === 'CHOICE'}
												<p class="text-sm leading-6 text-muted-foreground">one is enough</p>
											{/if}
											{#if more?.note}
												<LongText
													text={more.note}
													{filesBase}
													plainTags
													class="text-sm leading-6 text-muted-foreground"
												/>
											{/if}
										</div>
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
										<ReadOrVisit url={l.url} title={l.label} />
										<!-- eslint-enable svelte/no-navigation-without-resolve -->
										{#if l.note}
											<LongText
												text={l.note}
												{filesBase}
												plainTags
												class="text-sm leading-6 text-muted-foreground"
											/>
										{/if}
									</li>
								{/each}
							</ul>
						{/if}
						{#if s.asks}
							<p class="mt-5 flex items-center gap-2 text-base text-muted-foreground">
								<ListChecks class="size-4 shrink-0" aria-hidden="true" />
								A quiz with {questions(s.asks.count)}{s.asks.must
									? ', to pass before going on'
									: ''}
							</p>
						{/if}
					</SpineStop>
				{/each}
			</ol>
			<SpineEnd goal={page.title} arrived={now < 0} />

			{#if page.decisions.length}
				<section class="mt-20">
					<h2 class="text-2xl font-semibold tracking-tight">
						What {page.author} decided, and why
					</h2>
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
				<section class="mt-20">
					<h2 class="text-2xl font-semibold tracking-tight">Worth keeping</h2>
					<div class="mt-6 grid gap-8">
						{#each page.notes as n, i (i)}
							<LongText text={n} {filesBase} plainTags class="leading-7" />
						{/each}
					</div>
				</section>
			{/if}
		</div>
		<aside class="max-lg:order-first lg:sticky lg:top-22">{@render aside(count)}</aside>
	</div>
</article>
