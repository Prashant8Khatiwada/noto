<script lang="ts">
	// The quiz of a stop, while the road is being drawn. One question is open at a time; the
	// others say what they ask, and whether something is missing.
	import { tick } from 'svelte';
	import CircleAlert from '@lucide/svelte/icons/circle-alert';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import ArrowDown from '@lucide/svelte/icons/arrow-down';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import PenLine from '@lucide/svelte/icons/pen-line';
	import Plus from '@lucide/svelte/icons/plus';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import X from '@lucide/svelte/icons/x';
	import Choice from '#lib/components/app/Choice.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import {
		MAX_OPTIONS,
		MAX_QUESTIONS,
		newQuestion,
		QUIZ_POINTS,
		questionSchema,
		tidyQuiz,
		type Question
	} from '#lib/quiz.js';
	import { cn } from '#lib/utils.js';

	type Props = {
		quiz: Question[];
		must: boolean;
		/** which stop, so that several don't share their marks */
		name: string;
		/** let an AI write them */
		onmake: () => void;
	};
	let { quiz = $bindable(), must = $bindable(), name, onmake }: Props = $props();

	let open = $state<string | null>(null);
	let list = $state<HTMLElement>();
	const full = $derived(quiz.length >= MAX_QUESTIONS);
	/** What saving would say about it. */
	const missing = (q: Question) => {
		const [tidy] = tidyQuiz([q]);
		return tidy ? (questionSchema.safeParse(tidy).error?.issues[0].message ?? '') : '';
	};
	async function focus(id: string) {
		open = id;
		await tick();
		list?.querySelector<HTMLElement>(`[data-question="${id}"] textarea`)?.focus();
	}
	function add(kind: Question['kind']) {
		const q = newQuestion(kind);
		quiz.push(q);
		void focus(q.id);
	}
	async function addOption(q: Question) {
		q.options.push('');
		await tick();
		const all = list?.querySelectorAll<HTMLElement>(`[data-question="${q.id}"] [data-option]`);
		all?.[all.length - 1]?.focus();
	}
	function dropOption(q: Question, i: number) {
		q.options.splice(i, 1);
		if (q.right === i) q.right = -1;
		else if (q.right > i) q.right--;
	}
	function turn(q: Question) {
		q.kind = q.kind === 'PICK' ? 'OPEN' : 'PICK';
		if (q.kind === 'PICK' && !q.options.length) q.options = ['', '', ''];
	}
	function move(i: number, by: 1 | -1) {
		const [q] = quiz.splice(i, 1);
		quiz.splice(i + by, 0, q);
	}
</script>

<section class="border-t px-5 pt-4 pb-3" aria-label="Quiz">
	<div class="flex items-baseline gap-2">
		<h3 class="text-sm font-semibold">Quiz at the end</h3>
		{#if quiz.length}
			<span class="text-xs text-muted-foreground tabular-nums">{QUIZ_POINTS} points</span>
		{/if}
	</div>
	{#if quiz.length}
		<div
			class="mt-3 grid grid-cols-2 gap-2"
			role="radiogroup"
			aria-label="Does it have to be answered?"
		>
			{#each [{ on: false, label: 'Can be skipped' }, { on: true, label: 'Must be answered' }] as c (c.label)}
				<Choice
					name="quiz-{name}"
					value={c.on ? 'must' : 'may'}
					checked={must === c.on}
					onchoose={() => (must = c.on)}
					mark
					class="py-2 text-sm"
				>
					{c.label}
				</Choice>
			{/each}
		</div>
		{#if must}
			<p class="mt-2 text-sm leading-6 text-muted-foreground">
				The stops after it wait until it’s answered.
			</p>
		{/if}
		<ol bind:this={list} class="mt-3 grid gap-2">
			{#each quiz as q, i (q.id)}
				{@const wrong = missing(q)}
				<li
					data-question={q.id}
					class={cn('rounded-xl border', open === q.id && 'border-primary/40 bg-background/40')}
				>
					<div class="flex items-start gap-1 py-1.5 pr-1.5 pl-4">
						{#if open === q.id}
							<Textarea
								bind:value={q.ask}
								rows={1}
								maxlength={500}
								aria-label="Question {i + 1}"
								placeholder={q.kind === 'PICK' ? 'What do you ask?' : 'What should they explain?'}
								class="min-h-0 flex-1 resize-none border-0 bg-transparent px-0 py-1 text-[15px] leading-6 font-medium shadow-none focus-visible:ring-0 dark:bg-transparent"
							/>
						{:else}
							<button
								type="button"
								class="min-w-0 flex-1 rounded-sm py-1 text-left text-[15px] leading-6 outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
								onclick={() => focus(q.id)}
							>
								<span class="line-clamp-2">
									{q.ask.trim() || 'A question without words'}
								</span>
								{#if wrong}
									<span class="flex items-center gap-1.5 text-xs text-warning">
										<CircleAlert class="size-3.5 shrink-0" />
										{q.kind === 'PICK' && q.ask.trim() ? 'Mark the right answer' : 'Not finished'}
									</span>
								{/if}
							</button>
						{/if}
						<DropdownMenu.Root>
							<DropdownMenu.Trigger>
								{#snippet child({ props }: { props: Record<string, unknown> })}
									<Button
										{...props}
										variant="ghost"
										size="icon-sm"
										class="text-muted-foreground"
										aria-label="More for question {i + 1}"
									>
										<Ellipsis />
									</Button>
								{/snippet}
							</DropdownMenu.Trigger>
							<DropdownMenu.Content align="end" class="w-56">
								<DropdownMenu.Item onSelect={() => turn(q)}>
									{#if q.kind === 'PICK'}<PenLine /> Answer it in words{:else}
										<ListChecks /> Give answers to pick from
									{/if}
								</DropdownMenu.Item>
								<DropdownMenu.Item disabled={!i} onSelect={() => move(i, -1)}>
									<ArrowUp /> Move up
								</DropdownMenu.Item>
								<DropdownMenu.Item disabled={i === quiz.length - 1} onSelect={() => move(i, 1)}>
									<ArrowDown /> Move down
								</DropdownMenu.Item>
								<DropdownMenu.Separator />
								<DropdownMenu.Item variant="destructive" onSelect={() => quiz.splice(i, 1)}>
									<Trash2 /> Remove
								</DropdownMenu.Item>
							</DropdownMenu.Content>
						</DropdownMenu.Root>
					</div>
					{#if open === q.id}
						<div class="grid gap-2 px-4 pb-4">
							{#if q.kind === 'PICK'}
								<p class="text-xs text-muted-foreground">Mark the right one</p>
								{#each q.options.keys() as o (o)}
									<div class="flex items-center gap-2.5">
										<input
											type="radio"
											name="right-{q.id}"
											checked={q.right === o}
											onchange={() => (q.right = o)}
											aria-label="Answer {o + 1} is right"
											class="size-4 shrink-0 accent-primary"
										/>
										<Input
											data-option
											bind:value={q.options[o]}
											maxlength={300}
											autocomplete="off"
											aria-label="Answer {o + 1}"
											placeholder="Answer {o + 1}"
											onkeydown={(e: KeyboardEvent) => {
												if (e.key !== 'Enter' || e.isComposing) return;
												e.preventDefault();
												if (q.options.length < MAX_OPTIONS) void addOption(q);
											}}
										/>
										<Button
											variant="ghost"
											size="icon-sm"
											class="text-muted-foreground"
											aria-label="Remove answer {o + 1}"
											disabled={q.options.length < 3}
											onclick={() => dropOption(q, o)}
										>
											<X />
										</Button>
									</div>
								{/each}
								{#if q.options.length < MAX_OPTIONS}
									<Button
										variant="ghost"
										size="sm"
										class="-ml-2 justify-self-start text-muted-foreground"
										onclick={() => addOption(q)}
									>
										<Plus /> Another answer
									</Button>
								{/if}
							{/if}
							<Textarea
								bind:value={q.answer}
								rows={2}
								maxlength={4000}
								aria-label={q.kind === 'PICK' ? 'Why it’s right' : 'A good answer'}
								placeholder={q.kind === 'PICK'
									? 'Why it’s right, shown afterwards (optional)'
									: 'A good answer. It’s shown afterwards, to compare with.'}
								class="text-sm leading-6"
							/>
						</div>
					{/if}
				</li>
			{/each}
		</ol>
	{/if}
	<div class={cn('-mx-2 flex flex-wrap gap-y-0.5', quiz.length ? 'mt-2' : 'mt-1')}>
		{#each [{ icon: ListChecks, label: 'Pick the right answer', run: () => add('PICK') }, { icon: PenLine, label: 'Answer in words', run: () => add('OPEN') }, { icon: Sparkles, label: 'Let AI write them', run: onmake }] as b (b.label)}
			<Button
				variant="ghost"
				size="sm"
				class="px-2 text-muted-foreground"
				disabled={full}
				onclick={b.run}
			>
				<b.icon />
				{b.label}
			</Button>
		{/each}
	</div>
</section>
