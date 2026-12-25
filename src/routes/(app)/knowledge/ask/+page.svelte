<script lang="ts">
	// Ask: talk with your own AI. With "Use my notes" on, the lines that fit the
	// question go along, and the answer says which ones it used.
	import { onDestroy, tick, untrack } from 'svelte';
	import { beforeNavigate, goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { toast } from 'svelte-sonner';
	import ArrowUp from '@lucide/svelte/icons/arrow-up';
	import Copy from '@lucide/svelte/icons/copy';
	import FilePlus from '@lucide/svelte/icons/file-plus';
	import MessagesSquare from '@lucide/svelte/icons/messages-square';
	import Plus from '@lucide/svelte/icons/plus';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Square from '@lucide/svelte/icons/square';
	import ConfirmAction from '#lib/components/app/ConfirmAction.svelte';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import List from '#lib/components/app/List.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import { ui } from '#lib/components/app/ui-state.svelte.js';
	import Markdown from '#lib/components/items/Markdown.svelte';
	import NoteDialog from '#lib/components/items/NoteDialog.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { providerInfo } from '#lib/ai/providers.js';
	import {
		MAX_QUESTION,
		transcript,
		withoutMarks,
		type ChatEvent,
		type ChatMessage
	} from '#lib/chat.js';
	import { terms } from '#lib/terms.js';
	import { timeAgo } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// the start; the effect below follows later changes
	// svelte-ignore state_referenced_locally
	let id = $state<string | null>(data.chat?.id ?? null);
	// svelte-ignore state_referenced_locally
	let messages = $state.raw<ChatMessage[]>(data.chat?.messages ?? []);
	let text = $state('');
	let useNotes = $state(true);
	let coming = $state<string | null>(null); // the answer being written
	let box = $state<HTMLTextAreaElement | null>(null);
	let end = $state<HTMLElement | null>(null);
	let abort: AbortController | null = null;
	const busy = $derived(coming !== null);

	// another chat was opened (or none); refreshes of the same page change nothing
	let shown = false;
	$effect(() => {
		const { chat, question } = data;
		untrack(() => {
			if (busy || (shown && chat && chat.id === id)) return;
			shown = true;
			id = chat?.id ?? null;
			messages = chat?.messages ?? [];
			if (question) text = question;
			void tick().then(() => {
				if (messages.length) end?.scrollIntoView({ block: 'end' });
				box?.focus({ preventScroll: true });
			});
		});
	});
	beforeNavigate(() => abort?.abort());
	let here = true;
	onDestroy(() => {
		here = false;
		abort?.abort();
	});

	const near = () =>
		window.innerHeight + window.scrollY > document.documentElement.scrollHeight - 160;
	async function follow(always = false) {
		if (!always && !near()) return;
		await tick();
		end?.scrollIntoView({ block: 'end' });
	}

	async function send(e?: SubmitEvent) {
		e?.preventDefault();
		const question = text.trim();
		if (!question || busy) return;
		const before = messages;
		const wasId = id;
		messages = [...before, { role: 'user', text: question }];
		text = '';
		coming = '';
		// the first question moves the box to the foot of the page: keep the cursor in it
		void follow(true).then(() => box?.focus({ preventScroll: true }));

		let said = '';
		let answer: ChatMessage | null = null;
		let problem = '';
		abort = new AbortController();
		const { signal } = abort;
		try {
			const res = await fetch(resolve('/(app)/ai/chat'), {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ id, text: question, notes: useNotes }),
				signal
			});
			if (!res.ok || !res.body) {
				const body = (await res.json().catch(() => ({}))) as { message?: string };
				problem = body.message ?? 'The AI request failed. Try again.';
			} else {
				const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
				let rest = '';
				for (;;) {
					const { value, done } = await reader.read();
					if (done) break;
					const lines = (rest + value).split('\n');
					rest = lines.pop() ?? '';
					for (const line of lines) {
						const event = JSON.parse(line) as ChatEvent;
						if (event.t === 'start') id = event.id;
						else if (event.t === 'text') {
							said += event.v;
							coming = withoutMarks(said);
							void follow();
						} else if (event.t === 'done') answer = event.message;
						else problem = event.message;
					}
				}
			}
		} catch {
			if (!signal.aborted) problem = 'The connection was lost. Try again.';
		}
		abort = null;
		if (!answer && said.trim())
			answer = { role: 'assistant', text: withoutMarks(said), partial: true };
		coming = null;
		if (answer) {
			messages = [...messages, answer];
			void follow();
			// the chat has an address now, so a refresh or the back button finds it
			if (id !== wasId && here)
				// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved, plus the chat
				await goto(`${resolve('/(app)/knowledge/ask')}?c=${id}`, {
					replace: true,
					reset: false
				});
		} else {
			// nothing came: the question goes back in the box
			messages = before;
			id = wasId;
			text = text || question;
		}
		if (problem) toast.error(problem);
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
			e.preventDefault();
			void send();
		}
	}

	const kindNames = {
		project: 'project',
		decision: 'decision',
		note: 'note',
		todo: 'to-do',
		question: 'question'
	};
	const examples = [
		'What have I decided so far, and why?',
		'What is still open, and what should I do first?',
		'Explain a word or an idea to me simply'
	];
	const title = $derived(messages[0]?.text.replace(/\s+/g, ' ').slice(0, 90) ?? '');

	let saving = $state(false);
	let start = $state({ title: '', text: '' });
	function saveAsNote(i: number) {
		const asked = messages[i - 1]?.text.replace(/\s+/g, ' ').slice(0, 90) ?? '';
		start = { title: asked, text: messages[i].text.replace(/ \[\d+(?:, \d+)*\]/g, '') };
		saving = true;
	}
	async function copy(t: string) {
		await navigator.clipboard.writeText(t);
		toast.success('Copied');
	}
	function carryOver() {
		ui.conversation = transcript(messages);
		void goto(resolve('/(app)/import'));
	}
</script>

<!-- the other two views have a PageHeader, which sets the title -->
<svelte:head>
	{#if data.aiEnabled && !messages.length}<title>{terms.ask.label} · Sketchroad</title>{/if}
</svelte:head>

{#snippet composer()}
	<form
		onsubmit={send}
		class="rounded-2xl border bg-card shadow-xs transition-[border-color,box-shadow] focus-within:border-primary/50 focus-within:ring-2 focus-within:ring-primary/10"
	>
		<Textarea
			bind:ref={box}
			bind:value={text}
			{onkeydown}
			rows={1}
			maxlength={MAX_QUESTION}
			aria-label="Your question"
			placeholder={messages.length ? 'Ask more…' : 'Ask anything…'}
			class="max-h-60 min-h-14 resize-none border-0 bg-transparent px-5 pt-4 pb-1 text-base leading-7 focus-visible:ring-0 md:text-base dark:bg-transparent"
		/>
		<div class="flex items-center justify-between gap-3 px-3 pb-3 pl-5">
			<label
				class="flex items-center gap-2.5 text-sm text-muted-foreground"
				title="On: the notes that fit your question are sent along with it. Off: only what you type here."
			>
				<Switch bind:checked={useNotes} /> Use my notes
			</label>
			{#if busy}
				<Button
					type="button"
					variant="outline"
					size="icon"
					aria-label="Stop"
					onclick={() => abort?.abort()}
				>
					<Square class="fill-current" />
				</Button>
			{:else}
				<Button type="submit" size="icon" aria-label="Send" disabled={!text.trim()}>
					<ArrowUp />
				</Button>
			{/if}
		</div>
	</form>
{/snippet}

{#if !data.aiEnabled && !messages.length}
	<PageHeader title={terms.ask.label} description={terms.ask.hint} />
	<EmptyState
		icon={Sparkles}
		title="Connect your AI first"
		description="Ask uses your own key from Anthropic, OpenAI or Google. You pay them for what you use; Sketchroad adds nothing."
	>
		<Button class="mt-4" href={resolve('/(app)/settings')}>Add a key</Button>
	</EmptyState>
{:else if messages.length}
	<div class="mx-auto flex min-h-[calc(100dvh-11rem)] max-w-3xl flex-col">
		<PageHeader title={terms.ask.label} tabTitle={title || terms.ask.label}>
			{#snippet actions()}
				{#if !busy}
					<Button variant="outline" href={resolve('/(app)/knowledge/ask')}>
						<Plus /> New chat
					</Button>
				{/if}
			{/snippet}
		</PageHeader>
		<div class="grid gap-8" aria-live="polite" aria-busy={busy}>
			{#each messages as m, i (i)}
				{#if m.role === 'user'}
					<p
						class="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-md bg-secondary px-4 py-2.5 text-[15px] leading-7 wrap-anywhere whitespace-pre-wrap"
					>
						{m.text}
					</p>
				{:else}
					<article aria-label="Answer">
						<Markdown text={m.text} class="text-[15px] leading-7" />
						{#if m.partial}
							<p class="mt-2 text-sm text-muted-foreground">Stopped here.</p>
						{/if}
						{#if m.sources?.length}
							<div class="mt-4 text-sm">
								<p class="font-medium text-muted-foreground">From your notes</p>
								<ol class="mt-1 grid">
									{#each m.sources as s (s.n)}
										<li>
											<!-- eslint-disable svelte/no-navigation-without-resolve -- an address in the app, made by the server -->
											<a
												href={s.href}
												class="group -mx-2 flex items-baseline gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted/50"
											>
												<span class="text-muted-foreground tabular-nums">{s.n}</span>
												<span class="min-w-0 truncate group-hover:text-primary">{s.title}</span>
												<span class="ml-auto shrink-0 text-xs text-muted-foreground">
													{kindNames[s.kind]}
												</span>
											</a>
											<!-- eslint-enable svelte/no-navigation-without-resolve -->
										</li>
									{/each}
								</ol>
							</div>
						{/if}
						<div class="mt-2 -ml-2.5 flex gap-1">
							<Button
								variant="ghost"
								size="sm"
								class="text-muted-foreground"
								onclick={() => saveAsNote(i)}
							>
								<FilePlus /> Save as note
							</Button>
							<Button
								variant="ghost"
								size="sm"
								class="text-muted-foreground"
								onclick={() => copy(m.text)}
							>
								<Copy /> Copy
							</Button>
						</div>
					</article>
				{/if}
			{/each}
			{#if coming !== null}
				<article aria-label="Answer">
					{#if coming}
						<Markdown text={coming} class="text-[15px] leading-7" />
					{:else}
						<p class="animate-pulse text-[15px] leading-7 text-muted-foreground">
							{useNotes ? 'Looking through your notes…' : 'Thinking…'}
						</p>
					{/if}
				</article>
			{/if}
		</div>
		{#if !busy}
			<div class="mt-8 flex flex-wrap items-center gap-2 border-t pt-4">
				<Button
					variant="ghost"
					size="sm"
					onclick={carryOver}
					title="Opens Import a chat with this chat filled in. You check it before anything is saved."
				>
					<MessagesSquare /> Make a project or to-dos of this chat
				</Button>
				{#if id && data.chat}
					<span class="ml-auto">
						<ConfirmAction
							action="?/delete"
							label="Delete chat"
							question="Delete this chat?"
							description="Notes you saved from it stay."
							confirmLabel="Delete"
							success="Chat deleted"
						>
							<input type="hidden" name="id" value={id} />
						</ConfirmAction>
					</span>
				{/if}
			</div>
		{/if}
		<div class="sticky bottom-0 mt-auto bg-background pt-6 pb-6">{@render composer()}</div>
		<div bind:this={end}></div>
	</div>
{:else}
	<div class="mx-auto grid max-w-3xl gap-10 pt-4 md:pt-10">
		<header class="grid justify-items-center gap-4 text-center">
			<h1 class="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
				What do you want to know?
			</h1>
			<p class="max-w-xl text-base leading-7 text-pretty text-muted-foreground">
				Ask about what you wrote, or about anything else. Answers from your notes show which ones
				they came from.
			</p>
		</header>
		<div class="grid gap-3">
			{@render composer()}
			{#if data.provider}
				<p class="text-center text-xs text-muted-foreground">
					Goes to {providerInfo[data.provider].label} with your key. With notes on, the ones that fit
					your question are sent too.
				</p>
			{/if}
		</div>
		<ul class="mx-auto grid w-fit gap-1 text-center">
			{#each examples as q (q)}
				<li>
					<Button
						variant="ghost"
						class="text-muted-foreground"
						onclick={() => {
							text = q;
							box?.focus();
						}}
					>
						{q}
					</Button>
				</li>
			{/each}
		</ul>
		{#if data.chats.length}
			<Section title="Earlier chats">
				<List>
					{#each data.chats as c (c.id)}
						<li>
							<a
								href="{resolve('/(app)/knowledge/ask')}?c={c.id}"
								class="flex items-baseline gap-4 px-4 py-3 text-sm transition hover:bg-muted/30"
							>
								<span class="min-w-0 truncate font-medium">{c.title}</span>
								<span class="ml-auto shrink-0 text-xs text-muted-foreground">
									{timeAgo(c.updatedAt)}
								</span>
							</a>
						</li>
					{/each}
				</List>
			</Section>
		{/if}
	</div>
{/if}

<NoteDialog bind:open={saving} {start} chooseProject />
