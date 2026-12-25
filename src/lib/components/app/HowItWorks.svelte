<script lang="ts">
	// How Sketchroad works, one thing at a time: a short list to pick from, and for each
	// an example, a sentence or two, and a way to try it.
	import type { Component } from 'svelte';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import PenLine from '@lucide/svelte/icons/pen-line';
	import Scale from '@lucide/svelte/icons/scale';
	import Signpost from '@lucide/svelte/icons/signpost';
	import StickyNote from '@lucide/svelte/icons/sticky-note';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { cn } from '#lib/utils.js';
	import { ui } from './ui-state.svelte.js';

	let { open = $bindable(false) }: { open?: boolean } = $props();

	type Topic = {
		name: string;
		icon: Component;
		title: string;
		text: string;
		/** what you do, and what comes of it */
		example: [string, string][];
		go: string;
		run: () => unknown;
	};
	const topics: Topic[] = [
		{
			name: 'Write a line',
			icon: PenLine,
			title: 'How a line starts decides what it becomes',
			text: 'Add #project, @fri or +tag anywhere in the line to file it, date it or group it.',
			example: [
				['Landlord called back', 'a note on the day'],
				['[] Email the landlord', 'a to-do'],
				['? Does the lease allow pets', 'a question, open until you answer it']
			],
			go: 'Write on Today',
			run: () => goto(resolve('/(app)/today'))
		},
		{
			name: 'Plan a roadmap',
			icon: Signpost,
			title: 'The way to something, in stages',
			text: 'A project and its roadmap are one thing: draw it, and its stops are the project’s to-dos.',
			example: [
				['Draw your own', 'every stop is a page: words, pictures, links, questions, to-dos'],
				['Draw a project you have', 'on its Roadmap tab: its to-dos are laid out as a start'],
				['Tick one off', 'on the road, on Today or in the project; the road moves on']
			],
			go: 'Open Roadmap',
			run: () => goto(resolve('/(app)/roadmap'))
		},
		{
			name: 'Paste an AI chat',
			icon: MessagesSquare,
			title: 'Turn a long chat into things you can use',
			text: 'You choose what to make of it and check it first. Nothing is saved before that.',
			example: [
				['Paste the chat', 'from ChatGPT, Claude or another'],
				['Choose', 'a roadmap, to-dos, notes or reference']
			],
			go: 'Import a chat',
			run: () => goto(resolve('/(app)/import'))
		},
		{
			name: 'Sticky notes',
			icon: StickyNote,
			title: 'For what has no place yet',
			text: 'They save while you write. Drop one on a pinned project in the sidebar to file it there.',
			example: [
				['⌘ J', 'opens the board on any page'],
				['Drag a note out', 'it stays on screen until you close it']
			],
			go: 'Open the notes',
			run: () => (ui.notes = true)
		},
		{
			name: 'Keep reference',
			icon: BookOpen,
			title: 'Links and facts you come back to',
			text: 'Three ways in, one result: they all end up under Reference in the project.',
			example: [
				['# Rental sites +resources', 'written as a line'],
				['Add, next to Reference', 'filled in as a form'],
				['Paste an AI chat', 'many at once']
			],
			go: 'Open Projects',
			run: () => goto(resolve('/(app)/projects'))
		},
		{
			name: 'Decide, and find it',
			icon: Scale,
			title: 'Remember what you chose, and why',
			text: 'A decision can settle open questions. Everything you ever wrote can be searched.',
			example: [
				['Record a decision', 'what you chose and the reason'],
				['⌘ K', 'finds any note, project or page'],
				['Ask, in Knowledge', 'answers from your notes, with your AI key']
			],
			go: 'Open Decisions',
			run: () => goto(resolve('/(app)/decisions'))
		}
	];
	let at = $state(0);
	const topic = $derived(topics[at]);
</script>

<Dialog.Root bind:open>
	<Dialog.Content size="xl" class="sm:min-h-[30rem] sm:p-8">
		<Dialog.Header>
			<Dialog.Title class="text-xl tracking-tight">How Sketchroad works</Dialog.Title>
			<Dialog.Description class="sr-only">Pick a topic to read about it.</Dialog.Description>
		</Dialog.Header>

		<div class="grid flex-1 gap-8 sm:grid-cols-[12rem_1fr] sm:gap-12">
			<ul class="-ml-3 grid content-start gap-1 max-sm:hidden">
				{#each topics as t, i (t.name)}
					<li>
						<button
							type="button"
							aria-current={i === at ? 'true' : undefined}
							class={cn(
								'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors',
								i === at
									? 'font-medium text-foreground'
									: 'text-muted-foreground hover:text-foreground'
							)}
							onclick={() => (at = i)}
						>
							<t.icon class="size-4 shrink-0 {i === at ? 'text-primary' : ''}" />
							{t.name}
						</button>
					</li>
				{/each}
			</ul>

			<section class="flex flex-col gap-4" aria-live="polite">
				<h3 class="text-lg font-semibold text-balance">{topic.title}</h3>
				<p class="max-w-prose text-[15px] leading-relaxed text-muted-foreground">{topic.text}</p>
				<dl class="my-3 grid gap-5">
					{#each topic.example as [does, gives] (does)}
						<div>
							<dt class="text-base font-medium">{does}</dt>
							<dd class="mt-0.5 text-muted-foreground">{gives}</dd>
						</div>
					{/each}
				</dl>
				<div class="mt-auto flex items-center justify-between gap-3 pt-4">
					<Button
						variant="outline"
						onclick={() => {
							open = false;
							void topic.run();
						}}
					>
						{topic.go}
					</Button>
					<Button variant="ghost" onclick={() => (at = (at + 1) % topics.length)}>
						{topics[(at + 1) % topics.length].name}
						<ArrowRight />
					</Button>
				</div>
			</section>
		</div>
	</Dialog.Content>
</Dialog.Root>
