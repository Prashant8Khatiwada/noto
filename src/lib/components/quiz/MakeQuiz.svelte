<script lang="ts">
	// An AI writes the questions: one's own, in one press; or any free chat, where one press copies
	// the prompt and opens it, and another brings the answer back. Nothing is saved by it: the
	// questions land in the editor, to look over.
	import { toast } from 'svelte-sonner';
	import ClipboardPaste from '@lucide/svelte/icons/clipboard-paste';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { askAi } from '#lib/components/ai/ask.js';
	import Field from '#lib/components/app/Field.svelte';
	import Picker from '#lib/components/app/Picker.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import {
		MAX_QUESTIONS,
		MIXES,
		questions,
		quizPrompt,
		readMade,
		tidyQuiz,
		type Made,
		type Mix,
		type QuizStop,
		type QuizWish
	} from '#lib/quiz.js';
	import type { DraftStop } from '#lib/road-draft.js';

	type Props = { open: boolean; stops: DraftStop[]; at: number; road: string };
	let { open = $bindable(), stops = $bindable(), at, road }: Props = $props();

	const CHATS = [
		{ name: 'ChatGPT', href: 'https://chatgpt.com/' },
		{ name: 'Claude', href: 'https://claude.ai/new' },
		{ name: 'Gemini', href: 'https://gemini.google.com/app' }
	];
	/** as many as fit into one answer */
	const MOST_STOPS = 12;
	let scope = $state('this');
	let count = $state('3');
	let mix = $state<Mix>('both');
	let working = $state(false);
	let waiting = $state(false);
	let pasted = $state('');
	let box = $state<HTMLTextAreaElement | null>(null);
	$effect(() => {
		if (open) return;
		waiting = false;
		pasted = '';
		scope = 'this';
	});

	const textOf = (s: DraftStop) =>
		[
			s.note.trim(),
			...s.parts
				.filter((p) => p.title.trim() || p.note.trim())
				.map((p) => `- ${p.title.trim()}${p.note.trim() && `: ${p.note.trim()}`}`)
		]
			.filter(Boolean)
			.join('\n');
	/** without one yet, and with something to ask about */
	const without = $derived(
		stops
			.map((s, i) => ({ s, i }))
			.filter(({ s }) => !s.quiz.length && (s.title.trim() || textOf(s)))
			.slice(0, MOST_STOPS)
	);
	const chosen = $derived(scope === 'all' ? without : [{ s: stops[at], i: at }]);
	const blank = $derived(chosen.every(({ s }) => !s.title.trim() && !textOf(s)));
	const wish = $derived<QuizWish>({
		road: road.trim(),
		stops: chosen.map(({ s, i }): QuizStop => ({
			number: i + 1,
			title: s.title.trim() || `Stop ${i + 1}`,
			text: textOf(s).slice(0, chosen.length > 1 ? 2500 : 12_000)
		})),
		count: Number(count),
		mix
	});

	function take(made: Made, cutOff = false) {
		let n = 0;
		const only = chosen.length === 1 ? chosen[0].i : null;
		for (const m of made) {
			const to = only ?? (m.stop ? m.stop - 1 : -1);
			if (!chosen.some((c) => c.i === to)) continue;
			const { quiz } = stops[to];
			if (quiz.length >= MAX_QUESTIONS) continue;
			quiz.push(...tidyQuiz([m.question]));
			n++;
		}
		if (!n) {
			toast.error('There were no questions for this in the answer. Try once more.');
			return;
		}
		open = false;
		if (cutOff) toast.warning(`${questions(n)} added. The answer stopped in the middle.`);
		else toast.success(`${questions(n)} added. Look them over, then save.`);
	}
	async function make() {
		working = true;
		const res = await askAi<{ made: Made }>(resolve('/(app)/ai/quiz'), wish);
		working = false;
		if (res && open) take(res.made);
	}
	async function goTo(href: string) {
		try {
			await navigator.clipboard.writeText(quizPrompt(wish));
		} catch {
			toast.error('Your browser did not allow copying.');
			return;
		}
		waiting = true;
		window.open(href, '_blank', 'noopener');
	}
	function read(text: string) {
		pasted = text;
		const { made, cutOff } = readMade(text);
		if (made.length) take(made, cutOff);
	}
	async function paste() {
		try {
			read(await navigator.clipboard.readText());
		} catch {
			// not allowed to look: then they paste it themselves
			box?.focus();
			toast.info('Paste it into the box.');
		}
	}
	/** also with the cursor anywhere else */
	function onpaste(e: ClipboardEvent) {
		if (!open || !waiting || e.target === box) return;
		const text = e.clipboardData?.getData('text/plain');
		if (!text) return;
		e.preventDefault();
		read(text);
	}
</script>

<svelte:window {onpaste} />

<Dialog.Root bind:open>
	<Dialog.Content>
		{#if !waiting}
			<Dialog.Header>
				<Dialog.Title>Let AI write the questions</Dialog.Title>
				<Dialog.Description class="truncate">
					{scope === 'all' ? road : stops[at]?.title || `Stop ${at + 1}`}
				</Dialog.Description>
			</Dialog.Header>
			<div class="grid gap-4 sm:grid-cols-2">
				{#if without.some((w) => w.i !== at)}
					<Field label="For" class="sm:col-span-2">
						<Picker
							bind:value={scope}
							label="For"
							options={[
								{ value: 'this', label: 'This stop' },
								{
									value: 'all',
									label: `${without.length === 1 ? 'The stop' : `${without.length} stops`} without a quiz`
								}
							]}
						/>
					</Field>
				{/if}
				<Field label={scope === 'all' ? 'Questions for each' : 'Questions'}>
					<Picker
						bind:value={count}
						label="Questions"
						options={['2', '3', '5', '8'].map((value) => ({ value, label: value }))}
					/>
				</Field>
				<Field label="Answered how">
					<Picker
						bind:value={() => mix as string, (v) => (mix = v as Mix)}
						label="Answered how"
						options={Object.entries(MIXES).map(([value, label]) => ({ value, label }))}
					/>
				</Field>
			</div>
			{#if blank}
				<p class="leading-6 text-muted-foreground">
					Name the stop first, or write something on it: that’s what they’re about.
				</p>
			{/if}
			{#if page.data.aiEnabled === true}
				<Button size="lg" disabled={working || blank} aria-busy={working} onclick={make}>
					{#if working}<LoaderCircle class="animate-spin" /> Writing…{:else}
						<Sparkles /> Write them
					{/if}
				</Button>
			{:else}
				<div class="grid gap-2">
					<Button size="lg" disabled={blank} onclick={() => goTo(CHATS[0].href)}>
						Copy the prompt and open ChatGPT <ExternalLink />
					</Button>
					<div class="grid grid-cols-2 gap-2">
						{#each CHATS.slice(1) as c (c.name)}
							<Button variant="outline" disabled={blank} onclick={() => goTo(c.href)}>
								or {c.name}
								<ExternalLink />
							</Button>
						{/each}
					</div>
				</div>
			{/if}
		{:else}
			<Dialog.Header>
				<Dialog.Title>Bring the answer back</Dialog.Title>
				<Dialog.Description>
					The prompt is copied. Paste it there, send it, and copy the whole answer.
				</Dialog.Description>
			</Dialog.Header>
			<Button size="lg" onclick={paste}><ClipboardPaste /> Paste the answer</Button>
			<Field
				label="or paste it here"
				errors={pasted.trim()
					? ['There are no questions to read in that. Copy the whole answer.']
					: undefined}
			>
				<Textarea
					bind:ref={box}
					bind:value={() => pasted, read}
					rows={3}
					class="field-sizing-fixed max-h-40"
				/>
			</Field>
			<Button
				variant="ghost"
				class="justify-self-start text-muted-foreground"
				onclick={() => (waiting = false)}
			>
				Copy the prompt again
			</Button>
		{/if}
	</Dialog.Content>
</Dialog.Root>
