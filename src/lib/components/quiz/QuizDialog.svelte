<script lang="ts">
	// Answering the quiz of a stop, one question at a time. A wrong pick can be tried again right
	// away. What's answered in words is judged by nobody: the author's answer is shown, and one
	// says oneself whether one got it. What isn't got yet comes round again.
	import { tick } from 'svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { toast } from 'svelte-sonner';
	import Check from '@lucide/svelte/icons/check';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import JournalIcon from '#lib/components/app/icons/JournalIcon.svelte';
	import Star from '@lucide/svelte/icons/star';
	import X from '@lucide/svelte/icons/x';
	import { invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import Markdown from '#lib/components/items/Markdown.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { POINTS } from '#lib/journal.js';
	import { QUIZ_POINTS, type Asked } from '#lib/quiz.js';
	import type { QuizToTake } from '#lib/server/repositories/quiz.js';
	import { cn } from '#lib/utils.js';
	import { taking } from './taking.svelte.js';

	let quiz = $state.raw<(QuizToTake & { canWrite: boolean }) | null>(null);
	let problem = $state('');
	/** the question on the screen; null: they're all got */
	let at = $state<string | null>(null);
	let tried = new SvelteSet<number>();
	let said = $state('');
	/** answered just now, and still to look at */
	let shown = $state(false);
	let busy = $state(false);
	/** with the last answer the points came */
	let earned = $state(false);

	const q = $derived(quiz?.questions.find((x) => x.id === at));
	const number = $derived(quiz?.questions.findIndex((x) => x.id === at) ?? 0);

	$effect(() => {
		const { open, stop } = taking;
		if (!open || !stop) return;
		quiz = null;
		problem = '';
		earned = false;
		const gone = new AbortController();
		fetch(resolve('/(app)/quiz/[id]', { id: stop }), { signal: gone.signal })
			.then(async (res) => {
				const got = (await res.json()) as typeof quiz & { message?: string };
				if (!res.ok || !got) problem = got?.message ?? 'That did not work.';
				else {
					quiz = got;
					go(got.questions.find((x) => !x.got)?.id ?? null);
				}
			})
			.catch(() => {
				if (!gone.signal.aborted) problem = 'That did not work. Close this and try again.';
			});
		return () => gone.abort();
	});

	function go(id: string | null) {
		at = id;
		shown = false;
		tried.clear();
		said = quiz?.questions.find((x) => x.id === id)?.said ?? '';
	}
	/** The next one that isn't got yet, round again from the beginning. */
	function next() {
		const all = quiz?.questions ?? [];
		const here = all.findIndex((x) => x.id === at);
		go([...all.slice(here + 1), ...all.slice(0, here + 1)].find((x) => !x.got)?.id ?? null);
	}

	type Result = { right: boolean; now: boolean; question: Asked };
	async function send(body: Record<string, unknown>): Promise<Result | null> {
		if (!quiz || !at) return null;
		busy = true;
		try {
			const res = await fetch(resolve('/(app)/quiz/[id]', { id: quiz.id }), {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ question: at, ...body })
			});
			const got = (await res.json()) as Result & { message?: string };
			if (!res.ok) throw new Error(got.message);
			quiz = {
				...quiz,
				questions: quiz.questions.map((x) => (x.id === at ? got.question : x))
			};
			if (got.now) {
				earned = true;
				void invalidateAll();
			}
			return got;
		} catch (e) {
			toast.error((e as Error).message || 'That did not work. Try again.');
			return null;
		} finally {
			busy = false;
		}
	}
	let onward = $state<HTMLElement | null>(null);
	async function pick(i: number) {
		if (busy || shown || tried.has(i)) return;
		const got = await send({ pick: i });
		if (!got) return;
		if (!got.right) return void tried.add(i);
		shown = true;
		await tick();
		onward?.focus();
	}
	async function compare() {
		if (!said.trim() || busy) return;
		if (await send({ said })) shown = true;
	}
	async function judge(got: boolean) {
		if (await send({ got })) next();
	}
	function close() {
		taking.open = false;
		// how far one is, on the road
		if (!earned) void invalidateAll();
	}
</script>

{#snippet theirs(text: string)}
	<div class="rounded-xl border bg-card px-4 py-3">
		<Markdown {text} plainTags class="text-[15px] leading-7" />
	</div>
{/snippet}

<Dialog.Root bind:open={() => taking.open, (v) => (v ? (taking.open = true) : close())}>
	<Dialog.Content class="gap-5">
		{#if quiz && q}
			<Dialog.Header>
				<Dialog.Description class="truncate pr-8">{quiz.stop}</Dialog.Description>
				<div class="flex items-center gap-3">
					<Dialog.Title>Question {number + 1} of {quiz.questions.length}</Dialog.Title>
					<div class="flex gap-1.5" aria-hidden="true">
						{#each quiz.questions as x (x.id)}
							<span
								class={cn(
									'size-2 rounded-full',
									x.got ? 'bg-success' : x.id === at ? 'bg-primary' : 'bg-muted-foreground/30'
								)}
							></span>
						{/each}
					</div>
				</div>
			</Dialog.Header>
			{#key q.id}
				<div class="appear grid gap-4">
					<Markdown text={q.ask} plainTags class="text-lg leading-8 font-medium text-pretty" />
					{#if q.kind === 'PICK'}
						<ul class="grid gap-2" aria-label="Answers">
							{#each q.options as option, i (i)}
								{@const right = shown && q.right === i}
								{@const wrong = tried.has(i)}
								<li>
									<button
										type="button"
										disabled={busy || shown || wrong}
										onclick={() => pick(i)}
										class={cn(
											'flex w-full items-start gap-3 rounded-xl border bg-card px-4 py-3 text-left text-[15px] leading-6 outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
											!shown && !wrong && 'hover:border-primary/60',
											right && 'border-success bg-success/10',
											wrong && 'text-muted-foreground line-through decoration-muted-foreground/50',
											shown && !right && !wrong && 'text-muted-foreground'
										)}
									>
										<span
											class={cn(
												'mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border',
												right && 'border-success bg-success text-background',
												wrong && 'border-destructive text-destructive'
											)}
										>
											{#if right}<Check class="size-3.5" />{:else if wrong}<X
													class="size-3.5"
												/>{/if}
										</span>
										<span class="min-w-0 wrap-anywhere">{option}</span>
									</button>
								</li>
							{/each}
						</ul>
						<div aria-live="polite" class="grid gap-4">
							{#if shown}
								{#if q.answer}
									<Markdown
										text={q.answer}
										plainTags
										class="text-[15px] leading-7 text-muted-foreground"
									/>
								{/if}
								<Button bind:ref={onward} size="lg" onclick={next}>Go on</Button>
							{:else if tried.size}
								<p class="text-sm text-muted-foreground">Not that one. Try again.</p>
							{/if}
						</div>
					{:else if !shown}
						<Textarea
							bind:value={said}
							rows={4}
							maxlength={4000}
							aria-label="Your answer"
							placeholder="In your own words"
							class="text-[15px] leading-7"
							onkeydown={(e: KeyboardEvent) => {
								if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void compare();
							}}
						/>
						<Button size="lg" disabled={busy || !said.trim()} onclick={compare}>
							{q.answer === null ? 'Show the answer' : 'Compare again'}
						</Button>
					{:else}
						<div class="grid gap-1.5">
							<h3 class="text-sm font-semibold">You wrote</h3>
							{@render theirs(q.said)}
						</div>
						{#if q.answer}
							<div class="grid gap-1.5">
								<h3 class="text-sm font-semibold">A good answer</h3>
								{@render theirs(q.answer)}
							</div>
						{/if}
						<div class="grid grid-cols-2 gap-2">
							<Button size="lg" variant="outline" disabled={busy} onclick={() => judge(false)}>
								Not yet
							</Button>
							<Button size="lg" disabled={busy} onclick={() => judge(true)}>
								<Check /> I got it
							</Button>
						</div>
					{/if}
				</div>
			{/key}
		{:else if quiz && earned}
			<div class="grid justify-items-center gap-2 pt-4 text-center">
				<span class="pop grid size-16 place-items-center rounded-full bg-primary/12">
					<Star class="size-8 fill-primary/30 text-primary" aria-hidden="true" />
				</span>
				<Dialog.Title class="mt-2 text-xl">You got all of it</Dialog.Title>
				<Dialog.Description class="text-[15px]">
					{QUIZ_POINTS} points for “{quiz.stop}”
				</Dialog.Description>
			</div>
			<div class="grid gap-2">
				{#if quiz.canWrite}
					<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved, with the stop -->
					<Button
						size="lg"
						variant="outline"
						href="{resolve('/(app)/journal/new')}?stop={quiz.id}"
						onclick={() => (taking.open = false)}
					>
						<JournalIcon /> Write about it too
						<span class="text-muted-foreground tabular-nums">+{POINTS}</span>
					</Button>
					<!-- eslint-enable svelte/no-navigation-without-resolve -->
				{/if}
				<Button size="lg" onclick={close}>Go on</Button>
			</div>
		{:else if quiz}
			<Dialog.Header>
				<Dialog.Description class="truncate pr-8">{quiz.stop}</Dialog.Description>
				<Dialog.Title>What you answered</Dialog.Title>
			</Dialog.Header>
			<ol class="grid gap-6">
				{#each quiz.questions as x (x.id)}
					<li class="grid gap-2">
						<Markdown text={x.ask} plainTags class="text-[15px] leading-7 font-medium" />
						{#if x.kind === 'PICK' && x.right !== null}
							<p class="flex items-start gap-2 text-[15px] leading-6">
								<Check class="mt-1 size-4 shrink-0 text-success" aria-label="Right:" />
								{x.options[x.right]}
							</p>
						{:else if x.said}{@render theirs(x.said)}{/if}
						{#if x.answer}
							<Markdown text={x.answer} plainTags class="text-sm leading-6 text-muted-foreground" />
						{/if}
					</li>
				{/each}
			</ol>
		{:else}
			<Dialog.Title class="sr-only">Quiz</Dialog.Title>
			<div class="grid h-40 place-items-center text-center text-muted-foreground" role="status">
				{#if problem}{problem}{:else}
					<LoaderCircle class="size-5 animate-spin" aria-label="Loading" />
				{/if}
			</div>
		{/if}
	</Dialog.Content>
</Dialog.Root>
