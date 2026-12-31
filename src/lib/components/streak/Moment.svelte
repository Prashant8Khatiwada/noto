<script lang="ts">
	// A stop is reached: the road is drawn up to it, and then there's a choice, to write about
	// it for points or to go on without.
	import Flame from '@lucide/svelte/icons/flame';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import JournalIcon from '#lib/components/app/icons/JournalIcon.svelte';
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { POINTS } from '#lib/journal.js';
	import { takeQuiz } from '#lib/components/quiz/taking.svelte.js';
	import { questions, QUIZ_POINTS } from '#lib/quiz.js';
	import type { Standing } from '#lib/streak.js';
	import { moment } from './moment.svelte.js';

	let { standing }: { standing: Standing } = $props();
	const at = $derived(moment.stop);
	/** little lines around the stop, going outwards */
	const rays = Array.from({ length: 10 }, (_, i) => {
		const a = (i / 10) * 2 * Math.PI;
		const p = (r: number) => `${160 + Math.cos(a) * r} ${56 + Math.sin(a) * r}`;
		return `M${p(31)}L${p(42)}`;
	});
</script>

<Dialog.Root bind:open={moment.open}>
	<Dialog.Content size="sm" showCloseButton={false} class="gap-0 text-center">
		{#if at}
			<svg viewBox="0 0 320 112" class="mx-auto w-full max-w-80" fill="none" aria-hidden="true">
				<path
					d="M160 56C205 56 235 82 312 66"
					class="stroke-border"
					stroke-width="3"
					stroke-linecap="round"
					stroke-dasharray="2 9"
				/>
				<path
					d="M8 74C70 96 100 56 160 56"
					class="pencil stroke-primary [animation-duration:700ms]"
					pathLength="1"
					stroke-width="3.5"
					stroke-linecap="round"
				/>
				<g class="pop fill-primary [animation-delay:600ms]">
					<circle cx="160" cy="56" r="23" />
					<path
						d="M150 57l7 7 13-14"
						class="pencil stroke-primary-foreground [animation-delay:850ms]"
						pathLength="1"
						stroke-width="4"
						stroke-linecap="round"
						stroke-linejoin="round"
					/>
				</g>
				{#each rays as d, i (i)}
					<path
						{d}
						class="burst stroke-warning [animation-delay:750ms]"
						stroke-width="3.5"
						stroke-linecap="round"
					/>
				{/each}
			</svg>
			<p class="mt-3 text-sm text-muted-foreground">
				{at.finished ? at.road : `Stop ${at.place} of ${at.places}`}
			</p>
			<Dialog.Title class="mt-1 text-xl leading-7 font-semibold tracking-tight text-balance">
				{at.finished ? 'You got there' : at.stop}
			</Dialog.Title>
			{#if standing.days > 1}
				<p class="mt-3 flex items-center justify-center gap-1.5 text-sm font-medium">
					<Flame class="size-4 fill-warning/30 text-warning" aria-hidden="true" />
					{standing.days} days in a row
				</p>
			{/if}
			<Dialog.Description class="mt-3 text-[15px] leading-6 text-muted-foreground">
				{#if at.quiz}
					{at.quiz.must && !at.finished
						? 'The next stop opens once you’ve answered its quiz.'
						: 'See what stayed with you.'}
				{:else if at.page}
					Your page about it is still in your journal.
				{:else}
					Say how it went and earn {POINTS} points.
				{/if}
			</Dialog.Description>
			<div class="mt-6 grid gap-2">
				{#if at.quiz}
					<Button
						size="lg"
						onclick={() => {
							moment.open = false;
							takeQuiz(at.id);
						}}
					>
						<ListChecks /> Answer {questions(at.quiz.count)}
						<span class="tabular-nums opacity-80">+{QUIZ_POINTS}</span>
					</Button>
				{/if}
				<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved, with the stop -->
				<Button
					size="lg"
					variant={at.quiz ? 'outline' : 'default'}
					href={at.page
						? resolve('/(app)/journal/[id]/edit', { id: at.page })
						: `${resolve('/(app)/journal/new')}?stop=${at.id}`}
					onclick={() => (moment.open = false)}
				>
					<JournalIcon />
					{#if at.page}Add to it{:else}
						Write about it <span class="tabular-nums opacity-80">+{POINTS}</span>
					{/if}
				</Button>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
				<Button
					variant="ghost"
					size="lg"
					class="text-muted-foreground"
					onclick={() => (moment.open = false)}
				>
					{#if at.quiz?.must && !at.finished}Later{:else}
						{at.finished ? 'Finish' : 'Move on'}{at.page && !at.quiz ? '' : ' without points'}
					{/if}
				</Button>
			</div>
		{/if}
	</Dialog.Content>
</Dialog.Root>
