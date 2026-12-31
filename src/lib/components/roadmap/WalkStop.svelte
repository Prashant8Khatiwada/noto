<script lang="ts">
	// A stop as it will be read, while walking a road that isn't saved yet. Ticks are only
	// for trying it out.
	import type { SvelteSet } from 'svelte/reactivity';
	import CircleQuestionMark from '@lucide/svelte/icons/circle-question-mark';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import Link from '@lucide/svelte/icons/link';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Split from '@lucide/svelte/icons/split';
	import ReadOrVisit from '#lib/components/reader/ReadOrVisit.svelte';
	import LongText from '#lib/components/reader/LongText.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { toUrl, type DraftStop, type Part } from '#lib/road-draft.js';
	import { questions, tidyQuiz } from '#lib/quiz.js';
	import { cn } from '#lib/utils.js';

	type Props = {
		stop: DraftStop;
		number: number;
		ticked: SvelteSet<string>;
		onwrite: () => void;
	};
	let { stop, number, ticked, onwrite }: Props = $props();
	const parts = $derived(stop.parts.filter((p) => p.title.trim() || p.url.trim()));
	const quiz = $derived(tidyQuiz(stop.quiz).length);
	const flip = (p: Part) => (ticked.has(p.key) ? ticked.delete(p.key) : ticked.add(p.key));
</script>

<div class="rounded-2xl border bg-card p-6" data-reading>
	{#if stop.label}<p class="font-hand text-[15px] leading-5 text-primary">{stop.label}</p>{/if}
	<h2 class="text-lg leading-7 font-semibold">{stop.title.trim() || `Stop ${number}`}</h2>
	{#if stop.note.trim()}
		<LongText text={stop.note} title={stop.title} class="mt-3 text-[15px] leading-7" plainTags />
	{/if}
	{#if parts.length}
		<ul class="mt-5 grid gap-3 text-[15px] leading-6">
			{#each parts as p (p.key)}
				{@const href = toUrl(p.url)}
				<li class={cn('flex items-start gap-3', p.level === 2 && 'pl-7')}>
					{#if p.kind === 'STEP' || p.kind === 'QUESTION'}
						<Checkbox
							checked={ticked.has(p.key)}
							onCheckedChange={() => flip(p)}
							aria-label={p.title || p.url}
							class="mt-1"
						/>
					{:else}
						{@const Icon = p.kind === 'LINK' ? Link : Split}
						<Icon class="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
					{/if}
					<span class={cn('min-w-0 flex-1', ticked.has(p.key) && 'text-muted-foreground')}>
						{#if href}
							<!-- eslint-disable svelte/no-navigation-without-resolve -- links to other sites -->
							<a
								{href}
								target="_blank"
								rel="noopener noreferrer nofollow"
								class="underline decoration-muted-foreground/40 underline-offset-4 hover:text-primary"
							>
								{p.title.trim() || p.url}
							</a>
							<ReadOrVisit url={href} title={p.title.trim() || p.url} />
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
						{:else}{p.title}{/if}
						{#if p.kind === 'QUESTION'}
							<CircleQuestionMark
								class="ml-1 inline size-4 text-muted-foreground"
								aria-label="Question"
							/>
						{/if}
						{#if p.note}
							<LongText
								text={p.note}
								title={p.title}
								class="mt-1 text-sm text-muted-foreground"
								plainTags
							/>
						{/if}
					</span>
				</li>
			{/each}
		</ul>
	{/if}
	{#if quiz}
		<p class="mt-5 flex items-center gap-2 border-t pt-4 text-sm text-muted-foreground">
			<ListChecks class="size-4" aria-hidden="true" />
			A quiz with {questions(quiz)}{stop.quizMust ? ', to be answered before going on' : ''}
		</p>
	{/if}
	{#if !stop.note.trim() && !parts.length}
		<p class="mt-3 text-[15px] leading-7 text-muted-foreground">Nothing here yet.</p>
	{/if}
	<Button variant="ghost" size="sm" class="mt-5 -ml-2 text-muted-foreground" onclick={onwrite}>
		<Pencil /> Write on this stop
	</Button>
</div>
