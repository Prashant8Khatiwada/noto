<script lang="ts">
	// A project's roadmap: the road, and beside it the stop you're at, with its page, its
	// steps to tick, the day it's planned for, and what's still to find out.
	import type { Snippet } from 'svelte';
	import CircleQuestionMark from '@lucide/svelte/icons/circle-question-mark';
	import JournalIcon from '#lib/components/app/icons/JournalIcon.svelte';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import Lock from '@lucide/svelte/icons/lock';
	import Link from '@lucide/svelte/icons/link';
	import Paperclip from '@lucide/svelte/icons/paperclip';
	import Split from '@lucide/svelte/icons/split';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Section from '#lib/components/app/Section.svelte';
	import ReadOrVisit from '#lib/components/reader/ReadOrVisit.svelte';
	import LongText from '#lib/components/reader/LongText.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { everyNode, isQuestion, ticks, type RoadNode } from '#lib/outline.js';
	import type { Stop } from '#lib/roadmap.js';
	import type { OwnRoadmap } from '#lib/server/repositories/roadmaps.js';
	import { cn } from '#lib/utils.js';
	import type { Person } from '#lib/server/repositories/walking.js';
	import type { StepReading as Reading } from '#lib/server/repositories/reading.js';
	import type { PageOn } from '#lib/server/repositories/journal.js';
	import { POINTS } from '#lib/journal.js';
	import type { ItemRowData } from '#lib/server/repositories/items.js';
	import Fold from '#lib/components/app/Fold.svelte';
	import CopyButton from '#lib/components/app/CopyButton.svelte';
	import DateField from '#lib/components/app/DateField.svelte';
	import List from '#lib/components/app/List.svelte';
	import ItemRow from '#lib/components/items/ItemRow.svelte';
	import { postItem } from '#lib/components/items/post.js';
	import { dateToDay, type Day } from '#lib/utils/day.js';
	import { plainStep, stepMarkdown, stopMarkdown, written, type CopyAs } from '#lib/copy.js';
	import StepReading from '#lib/components/reading/StepReading.svelte';
	import { noteForStep } from '#lib/components/reading/reading.svelte.js';
	import { takeQuiz } from '#lib/components/quiz/taking.svelte.js';
	import { lockOf, questions as countOf, QUIZ_POINTS, type StopQuiz } from '#lib/quiz.js';
	import LineMenu from './LineMenu.svelte';
	import { postRoad } from './post.js';
	import RoadMap from './RoadMap.svelte';
	import StuckHere from './StuckHere.svelte';
	import { stageStop } from './stops.js';

	type Props = {
		road: Pick<OwnRoadmap, 'id' | 'title' | 'stages'> & {
			thread?: { slug: string; roadOnly: boolean };
			threadId?: string;
		};
		/** the project's open questions, on the road or not */
		questions?: ItemRowData[];
		today: Day;
		/** who's on it, with how far they are */
		people?: Person[];
		/** the stops someone wrote about in their journal */
		pages?: PageOn[];
		/** the notes attached to its stops and steps */
		reading?: Reading[];
		/** the quizzes of its stops, and how far you are with them */
		quizzes?: StopQuiz[];
		/** where ticks go: the road's own page, or the one of who walks along */
		path?: string;
		/** under the road */
		below?: Snippet;
	};
	let {
		road,
		questions = [],
		today,
		people,
		pages = [],
		reading = [],
		quizzes = [],
		path,
		below
	}: Props = $props();

	const stops = $derived<Stop[]>(road.stages.map(stageStop));
	const here = $derived(road.stages.find((s) => !s.done) ?? null);
	// a search leads to ?stop=, which can be a line inside a stop too
	const sought = $derived(path ? null : page.url.searchParams.get('stop'));
	const found = $derived(
		sought && road.stages.find((s) => everyNode([s]).some((n) => n.id === sought))
	);
	let picked = $derived<string | null>(found ? found.id : null);
	const current = $derived(road.stages.find((s) => s.id === picked) ?? here ?? road.stages.at(-1));

	const readingOf = (n: RoadNode) => reading.filter((r) => r.nodeId === n.id);
	const attachTo = (n: RoadNode) =>
		noteForStep({
			id: n.id,
			name: n.title,
			// written here, a note belongs to the project, unless there's only the road
			threadId: road.thread?.roadOnly ? null : (road.threadId ?? null),
			has: readingOf(n).map((r) => r.id)
		});
	const quiz = $derived(quizzes.find((q) => q.nodeId === current?.id));
	/** the stop before this one whose quiz has to be answered first */
	const lock = $derived(current && lockOf(road.stages, current, quizzes));
	const pageOf = (s: RoadNode) => pages.find((p) => p.nodeId === s.id);
	/** the stop just behind, while it has no page: asked once, under the next one */
	const behind = $derived.by(() => {
		if (!here || current !== here) return null;
		const last = road.stages[road.stages.indexOf(here) - 1];
		if (!last?.done || lock) return null;
		const asks = quizzes.some((q) => q.nodeId === last.id && !q.passed);
		return asks || !pageOf(last) ? { ...last, asks, written: !!pageOf(last) } : null;
	});

	// what you opened or closed yourself; otherwise only the topic that's next is open
	let opened = $state<Record<string, boolean>>({});
	const next = $derived(current?.children.find((c) => ticks(c) && !c.done)?.id);
	const isOpen = (n: RoadNode) =>
		opened[n.id] ??
		(n.id === next || !ticks(n) || (!!sought && everyNode([n]).some((x) => x.id === sought)));

	let busy = $state(false);
	async function set(n: RoadNode, on: boolean) {
		busy = true;
		await postRoad(path ?? resolve('/(app)/roadmap/[id]', { id: road.id }), 'tick', {
			node: n.id,
			on: on ? '1' : '0'
		});
		busy = false;
	}

	const copyOf =
		(n: RoadNode, markdown = stepMarkdown) =>
		(as: CopyAs) =>
			written(as, plainStep(n, page.url.origin), (s) => markdown(s));

	let side = $state<HTMLElement>();
	function select(id: string) {
		picked = id;
		// on narrow screens the stage is above the road
		if (side && side.getBoundingClientRect().bottom < 0)
			side.scrollIntoView({ behavior: 'smooth', block: 'start' });
	}
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- links to other sites -->
{#snippet out(n: RoadNode)}
	{#if n.url}
		<a
			href={n.url}
			target="_blank"
			rel="noopener noreferrer nofollow"
			class="rounded-sm underline decoration-muted-foreground/40 underline-offset-4 outline-none hover:text-primary hover:decoration-primary focus-visible:ring-3 focus-visible:ring-ring/50"
		>
			{n.title}
		</a>
		<ReadOrVisit url={n.url} title={n.title} />
	{:else}{n.title}{/if}
{/snippet}
<!-- eslint-enable svelte/no-navigation-without-resolve -->

{#snippet box(n: RoadNode)}
	{#if n.kind === 'LINK'}
		<Link class="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
	{:else if n.kind === 'CHOICE' && n.children.length}
		<Split
			class={cn('mt-1 size-4 shrink-0', n.done ? 'text-success' : 'text-muted-foreground')}
			aria-hidden="true"
		/>
	{:else}{@render tickBox(n)}{/if}
{/snippet}

{#snippet tickBox(n: RoadNode)}
	<Checkbox
		checked={n.done}
		disabled={busy || isQuestion(n) || (!!lock && !n.done)}
		onCheckedChange={(v: boolean) => set(n, v)}
		aria-label={n.title}
		title={isQuestion(n)
			? 'Answer it under Open loops'
			: lock && !n.done
				? `First the quiz at “${lock.title}”`
				: undefined}
		class="mt-1"
	/>
{/snippet}

{#snippet copyStep(n: RoadNode)}
	<Button
		variant="ghost"
		size="icon-xs"
		class="-mr-2 shrink-0 text-muted-foreground"
		aria-label="Attach a note to {n.title}"
		title="Attach a note to read"
		onclick={() => attachTo(n)}
	>
		<Paperclip />
	</Button>
	{#if path}
		<CopyButton
			name={n.title}
			get={copyOf(n)}
			class="opacity-0 group-hover/row:opacity-100 focus-visible:opacity-100 aria-expanded:opacity-100 pointer-coarse:opacity-100"
		/>
	{:else}
		<LineMenu roadId={road.id} node={n} copy={copyOf(n)} />
	{/if}
{/snippet}

{#snippet asked(n: RoadNode)}
	{#if isQuestion(n) && road.thread}
		<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved -->
		<a
			href={road.thread.roadOnly
				? resolve('/(app)/open-loops')
				: `${resolve('/(app)/projects/[slug]', { slug: road.thread.slug })}?view=loops`}
			class="text-xs font-medium whitespace-nowrap text-warning hover:underline"
		>
			Open question
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{/if}
{/snippet}

<div class="grid items-start gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1fr)_25rem]">
	<div class="min-w-0">
		<RoadMap
			{stops}
			goal={road.title}
			{today}
			{people}
			selected={current?.id ?? null}
			onselect={select}
		/>
		{#if below}<div class="mt-14">{@render below()}</div>{/if}
	</div>
	<aside
		bind:this={side}
		class="scroll-mt-20 max-xl:order-first xl:sticky xl:top-22 xl:max-h-[calc(100dvh-7rem)] xl:overflow-y-auto"
		aria-label="This stop"
		data-reading
	>
		{#if current}
			<Section title={current === here ? 'Your next stop' : 'This stop'}>
				{#snippet action()}
					{#if here && current !== here}
						<Button
							variant="ghost"
							size="sm"
							class="text-muted-foreground"
							onclick={() => (picked = null)}
						>
							Back to where I am
						</Button>
					{/if}
				{/snippet}
				{#if lock}
					<div
						class="mb-3 flex items-center gap-3 rounded-xl border border-primary/40 bg-primary/6 py-3 pr-3 pl-5"
					>
						<Lock class="size-4 shrink-0 text-primary" aria-hidden="true" />
						<p class="min-w-0 flex-1 text-[15px] leading-6">
							First the quiz at “{lock.title}”
						</p>
						<Button size="sm" onclick={() => takeQuiz(lock.id)}>Answer it</Button>
					</div>
				{/if}
				<div class="rounded-xl border bg-card">
					<div class="flex items-start gap-3 px-5 pt-4 pb-4">
						{@render box(current)}
						<div class="min-w-0 flex-1">
							{#if current.label}
								<p class="font-hand text-[15px] leading-5 text-primary">{current.label}</p>
							{/if}
							<h3
								class={cn(
									'text-base leading-6 font-medium',
									current.done && 'text-muted-foreground'
								)}
							>
								{current.title}
								{@render asked(current)}
							</h3>
							{#if current.note}
								<LongText
									text={current.note}
									title={current.title}
									doc="node:{current.id}"
									class="mt-2 text-[15px] leading-7"
								/>
							{/if}
							<StepReading notes={readingOf(current)} name={current.title} class="mt-3" />
							<Button variant="outline" size="xs" class="mt-3" onclick={() => attachTo(current)}>
								<Paperclip /> Attach a note to read
							</Button>
						</div>
						{#if path}
							<CopyButton
								name={current.title}
								get={copyOf(current, stopMarkdown)}
								class="-mr-1.5"
							/>
						{:else}
							<LineMenu
								roadId={road.id}
								node={current}
								stop
								copy={copyOf(current, stopMarkdown)}
								class="-mr-1.5"
							/>
						{/if}
					</div>
					{#if current.children.length}
						<ul class="border-t py-2 text-[15px]">
							{#each current.children as topic (topic.id)}
								{@const more = !!topic.note || topic.children.length > 0}
								{@const choice = topic.kind === 'CHOICE' && topic.children.length > 0}
								<li class="py-1.5 pr-3.5 pl-5">
									<div class="group/row flex items-start gap-3">
										{@render box(topic)}
										{#if more && !topic.url && !choice}
											<button
												type="button"
												aria-expanded={isOpen(topic)}
												onclick={() => (opened[topic.id] = !isOpen(topic))}
												class="flex min-w-0 flex-1 items-start justify-between gap-3 rounded-sm text-left leading-6 outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
											>
												<span class={cn('min-w-0', topic.done && 'text-muted-foreground')}>
													{topic.title}
												</span>
												<ChevronRight
													class={cn(
														'mt-1 size-4 shrink-0 text-muted-foreground transition-transform duration-250',
														isOpen(topic) && 'rotate-90'
													)}
												/>
											</button>
										{:else}
											<span
												class={cn(
													'min-w-0 flex-1 leading-6',
													topic.done && 'text-muted-foreground'
												)}
											>
												{@render out(topic)}
												{@render asked(topic)}
												{#if topic.kind === 'QUESTION' && !isQuestion(topic) && !topic.done}
													<CircleQuestionMark
														class="ml-1 inline size-4 text-muted-foreground"
														aria-label="Question"
													/>
												{/if}
												{#if choice}
													<span class="ml-1 text-xs whitespace-nowrap text-muted-foreground">
														one is enough
													</span>
												{/if}
											</span>
										{/if}
										{@render copyStep(topic)}
									</div>
									<StepReading
										notes={readingOf(topic)}
										name={topic.title}
										class="mt-1.5 mb-1 ml-7"
									/>
									{#if more}
										<Fold
											open={isOpen(topic) || !!topic.url || choice}
											class="grid gap-2 pt-1 pb-2 pl-7"
										>
											{#if topic.note}
												<LongText
													title={topic.title}
													doc="node:{topic.id}"
													text={topic.note}
													class="text-sm leading-6 text-muted-foreground"
												/>
											{/if}
											{#if topic.children.length}
												<ul class="grid gap-1.5">
													{#each topic.children as step (step.id)}
														<li class="group/row flex items-start gap-3 text-sm leading-6">
															{@render box(step)}
															<div
																class={cn('min-w-0 flex-1', step.done && 'text-muted-foreground')}
															>
																{@render out(step)}
																{@render asked(step)}
																{#if step.note}
																	<LongText
																		title={step.title}
																		doc="node:{step.id}"
																		text={step.note}
																		class="text-sm text-muted-foreground"
																	/>
																{/if}
																<StepReading
																	notes={readingOf(step)}
																	name={step.title}
																	class="mt-1.5"
																/>
															</div>
															{@render copyStep(step)}
														</li>
													{/each}
												</ul>
											{/if}
										</Fold>
									{/if}
								</li>
							{/each}
						</ul>
					{/if}
				</div>
				{@const written = pageOf(current)}
				{@const asks = !!quiz && !quiz.passed}
				{#if quiz && !lock}
					<div class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 px-1">
						<Button
							size="sm"
							variant={asks && current.done ? 'default' : 'outline'}
							onclick={() => takeQuiz(current.id)}
						>
							<ListChecks />
							{quiz.passed ? 'See the quiz' : quiz.got ? 'Go on with the quiz' : 'Answer the quiz'}
						</Button>
						<span class="text-sm text-muted-foreground">
							{#if quiz.passed}Answered{:else}
								{quiz.got ? `${quiz.got} of ${quiz.count} answered` : countOf(quiz.count)},
								{QUIZ_POINTS} points{quiz.must ? '. The next stop waits for it.' : ''}
							{/if}
						</span>
					</div>
				{/if}
				{#if current.done || written}
					<div class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 px-1">
						{#if written}
							<Button
								variant="outline"
								size="sm"
								href={resolve('/(app)/journal/[id]', { id: written.id })}
							>
								<JournalIcon /> Read your page
							</Button>
						{:else}
							<Button
								size="sm"
								variant={asks ? 'outline' : 'default'}
								href="{resolve('/(app)/journal/new')}?stop={current.id}"
							>
								<JournalIcon /> Write about this stop
							</Button>
							<span class="text-sm text-muted-foreground">{POINTS} points</span>
						{/if}
					</div>
				{:else if behind}
					<p class="mt-4 px-1 text-sm leading-6 text-muted-foreground">
						You reached “{behind.title}”.
						{#if behind.asks}
							<button
								type="button"
								class="font-medium text-primary underline-offset-4 hover:underline"
								onclick={() => takeQuiz(behind.id)}
							>
								Answer its quiz
							</button>
							for {QUIZ_POINTS} points{behind.written ? '.' : ', or'}
						{/if}
						{#if !behind.written}
							<a
								href="{resolve('/(app)/journal/new')}?stop={behind.id}"
								class="font-medium text-primary underline-offset-4 hover:underline"
							>
								{behind.asks ? 'write about it' : 'Write about it'}
							</a>
							for {POINTS}{behind.asks ? '' : ' points'}.
						{/if}
					</p>
				{/if}
				{#if current.item?.type === 'TODO' && !current.done}
					{@const id = current.item.id}
					<div
						class="mt-3 flex flex-wrap items-center gap-x-2 gap-y-2 px-1 text-sm text-muted-foreground"
					>
						<!-- on that day it's on Today, like any to-do -->
						<DateField
							size="sm"
							label="Plan this stop for a day"
							placeholder="Plan it for a day"
							value={current.item.day ? dateToDay(current.item.day) : ''}
							onchange={(day: string) =>
								postItem('move', { id, day }, day ? 'Planned' : 'No day any more')}
						/>
						{#if page.data.aiEnabled === true}
							{#key current.id}<StuckHere road={road.id} stop={current.id} />{/key}
						{/if}
					</div>
				{/if}
			</Section>
		{/if}
		{#if questions.length}
			<div class="mt-8">
				<Section title="Still to find out" count={questions.length}>
					<List>
						{#each questions.slice(0, 4) as q (q.id)}
							<ItemRow item={q} {today} showProject={false} />
						{/each}
					</List>
				</Section>
			</div>
		{/if}
	</aside>
</div>
