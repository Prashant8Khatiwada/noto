<script lang="ts">
	// A page about a stop. First it asks how: one question at a time, and beside it the page the
	// answers become, or an empty page. One can change over at any time, also once it's saved:
	// answers become text, and what was written freely stays, with new answers below it. What's written stays in this browser until it's saved.
	import { onMount, tick } from 'svelte';
	import { enhance } from '$app/forms';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import PenLine from '@lucide/svelte/icons/pen-line';
	import MessageCircleQuestionMark from '@lucide/svelte/icons/message-circle-question-mark';
	import ImagePlus from '@lucide/svelte/icons/image-plus';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import X from '@lucide/svelte/icons/x';
	import { toast } from 'svelte-sonner';
	import { resolve } from '$app/paths';
	import Choice from '#lib/components/app/Choice.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import { uploadAsMarkdown } from '#lib/components/items/upload.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import {
		answersSchema,
		articleOf,
		asksFor,
		askOf,
		asText,
		FREE,
		isFree,
		MOST,
		otherAsk,
		pictureIn,
		POINTS,
		proven,
		SLOTS,
		TITLE,
		type Answer
	} from '#lib/journal.js';
	import { cn } from '#lib/utils.js';
	import FreePage from './FreePage.svelte';
	import JournalSheet from './JournalSheet.svelte';

	type Props = {
		/** what the unsaved text is kept under */
		draft: string;
		/** in the browser's tab */
		tabTitle: string;
		road: string;
		stop: string;
		place: number;
		/** it's there already: only its text is changed */
		editing?: boolean;
		answers?: Answer[];
		photoId?: string | null;
		/** where Cancel leads */
		back: string;
	};
	let {
		draft,
		tabTitle,
		road,
		stop,
		place,
		editing = false,
		answers = [],
		photoId = null,
		back
	}: Props = $props();

	// made once: the page is keyed by what is written about
	// svelte-ignore state_referenced_locally
	let written = $state<Answer[]>(
		asksFor(place - 1).map((a, i) => {
			const had = answers.find((x) => SLOTS[i].asks.some((s) => s.id === x.ask));
			return had ? { ...had } : { ask: a.id, text: '' };
		})
	);
	// svelte-ignore state_referenced_locally
	let photo = $state(isFree(answers) ? '' : (photoId ?? ''));
	/** the question being asked; after the last one comes the photo */
	let at = $state(0);
	const LAST = SLOTS.length;

	// ---- or written by oneself
	/** how to write it has been chosen */
	// svelte-ignore state_referenced_locally
	let chosen = $state(editing);
	const had = (id: string) => answers.find((a) => a.ask === id)?.text ?? '';
	// svelte-ignore state_referenced_locally
	let free = $state(isFree(answers));
	let text = $state(had(FREE));
	// svelte-ignore state_referenced_locally
	let title = $state(free ? articleOf(answers, '').title : '');
	/** the text as the answers made it: until it's changed one can go back to the questions */
	let made = $state('');
	/** what was written freely, while questions add to it */
	let base = $state('');
	const answered = $derived(written.filter((a) => a.text.trim()));
	const canAsk = $derived(!text.trim() || text === made);
	const NAME = SLOTS.findIndex((s) => s.place === 'title');
	const blank = () => asksFor(place - 1).map((a) => ({ ask: a.id, text: '' }));
	function byMyself() {
		if (!free) {
			const page = articleOf(answered, '');
			const added = asText(page, photo);
			title = page.title;
			if (base) {
				// from here on it's one text
				text = [base, added].filter(Boolean).join('\n');
				base = made = photo = '';
				written = blank();
			} else made = text = added;
		}
		free = chosen = true;
	}
	function byQuestions() {
		if (free) {
			if (!canAsk) {
				base = text;
				photo = '';
				written = blank();
				at = 0;
			}
			written[NAME].text = title;
		}
		free = false;
		chosen = true;
		void focus();
	}
	// svelte-ignore state_referenced_locally
	if (editing && !free) byMyself();

	const said = $derived(
		free
			? [
					{ ask: FREE, text },
					{ ask: TITLE, text: title }
				].filter((a) => a.text.trim())
			: base
				? [
						{
							ask: FREE,
							text: [base, asText(articleOf(answered, ''), photo)].filter(Boolean).join('\n')
						},
						{ ask: TITLE, text: written[NAME].text }
					].filter((a) => a.text.trim())
				: answered
	);
	const picture = $derived(free ? pictureIn(text) : base ? pictureIn(said[0]?.text ?? '') : photo);
	/** beside the questions: only what they make */
	const article = $derived(articleOf(free ? said : answered, stop));
	const counts = $derived(proven(said, !!picture));
	const empty = $derived(free ? !text.trim() : !said.length && !photo);

	// ---- kept in this browser until it's saved
	const key = $derived(`journal:${draft}`);
	let ready = $state(false);
	let kept = '';
	type Kept = {
		written: Answer[];
		photo: string;
		free?: boolean;
		text?: string;
		title?: string;
		made?: string;
		base?: string;
	};
	const all = (): Kept => ({ written, photo, free, text, title, made, base });
	onMount(() => {
		const before = localStorage.getItem(key);
		try {
			const d = before ? (JSON.parse(before) as Kept) : null;
			// questions can have changed since
			if (d && d.written.length === LAST && answersSchema.safeParse(d.written).success) {
				written = d.written;
				photo = d.photo;
				free = d.free ?? free;
				text = d.text ?? text;
				title = d.title ?? title;
				made = d.made ?? made;
				base = d.base ?? base;
				chosen = true;
				const open = written.findIndex((a) => !a.text.trim());
				at = open < 0 ? LAST : open;
			}
		} catch {
			localStorage.removeItem(key);
		}
		kept = JSON.stringify(all());
		ready = true;
		void focus();
	});
	$effect(() => {
		const now = JSON.stringify(all());
		if (!ready || now === kept) return;
		kept = now;
		try {
			localStorage.setItem(key, now);
		} catch {
			// no room or not allowed: it's still on the page
		}
	});

	let box = $state<HTMLTextAreaElement | null>(null);
	async function focus() {
		await tick();
		box?.focus();
		box?.setSelectionRange(box.value.length, box.value.length);
	}
	function to(i: number) {
		at = Math.max(0, Math.min(LAST, i));
		void focus();
	}
	const pick = (what: string) =>
		to(
			SLOTS.findIndex((s) =>
				what === 'quote' || what === 'title' ? s.place === what : s.asks.some((a) => a.id === what)
			)
		);

	let uploading = $state(false);
	let input = $state<HTMLInputElement>();
	async function add(file: File | undefined) {
		if (!file) return;
		if (!file.type.startsWith('image/')) return void toast.error('Choose a picture.');
		uploading = true;
		const id = /\/files\/([0-9a-f-]{36})/.exec((await uploadAsMarkdown(file)) ?? '')?.[1];
		if (id) photo = id;
		uploading = false;
	}

	/** files on their way into the free page */
	let adding = $state(0);
	let form = $state<HTMLFormElement>();
	let paper = $state<{ focus: () => void }>();
	let pending = $state(false);
	let error = $state('');
	const send: NonNullable<Parameters<typeof enhance>[1]> = () => {
		pending = true;
		error = '';
		return async ({ result, update }) => {
			if (result.type === 'redirect' && !result.location.startsWith('/login'))
				localStorage.removeItem(key);
			if (result.type === 'failure') {
				const msg = result.data?.journalError;
				error = typeof msg === 'string' ? msg : 'That did not work';
			} else if (result.type === 'error') error = 'Something went wrong. Please try again.';
			else await update({ reset: false });
			pending = false;
		};
	};
</script>

{#snippet fields()}
	<input type="hidden" name="answers" value={JSON.stringify(said)} />
	<input type="hidden" name="photoId" value={picture} />
{/snippet}

{#snippet below()}
	{#if error}
		<p class="mt-4 text-sm font-medium text-destructive" role="alert">{error}</p>
	{/if}
	<p class="mt-5 text-sm leading-6 text-muted-foreground" aria-live="polite">
		{#if counts}
			<span class="font-medium text-foreground">{POINTS} points</span> for this stop.
		{:else if free}
			{POINTS} points once it says a little, or a photo has a few words.
		{:else}
			{POINTS} points once two answers say a little, or a photo has a few words.
		{/if}
	</p>
{/snippet}

{#snippet way(Icon: typeof PenLine, name: string, hint: string, go: () => void)}
	<li>
		<button
			type="button"
			class="group flex h-full w-full items-start gap-5 rounded-2xl border border-border/70 bg-card p-6 text-left transition outline-none hover:border-primary/40 hover:shadow-sm focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-7"
			onclick={go}
		>
			<span
				class="grid size-11 shrink-0 place-items-center rounded-full bg-primary/10 text-primary"
			>
				<Icon class="size-5" aria-hidden="true" />
			</span>
			<span class="min-w-0 flex-1">
				<span class="block text-lg leading-7 font-semibold tracking-tight">{name}</span>
				<span class="mt-1 block text-[15px] leading-7 text-muted-foreground">{hint}</span>
			</span>
			<ArrowRight
				class="mt-1.5 size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary"
				aria-hidden="true"
			/>
		</button>
	</li>
{/snippet}

{#snippet ways()}
	<!-- both ways stay in reach, whichever it was begun with -->
	<div role="radiogroup" aria-label="How to write it" class="flex flex-wrap gap-2">
		<Choice name="way" value="questions" checked={!free} onchoose={byQuestions} class="h-9">
			<MessageCircleQuestionMark
				class={cn('size-4', free ? 'text-muted-foreground' : 'text-primary')}
			/>
			<span class="text-sm font-medium">Answer questions</span>
		</Choice>
		<Choice name="way" value="free" checked={free} onchoose={byMyself} class="h-9">
			<PenLine class={cn('size-4', free ? 'text-primary' : 'text-muted-foreground')} />
			<span class="text-sm font-medium">Write freely</span>
		</Choice>
	</div>
{/snippet}

{#snippet meta()}
	<span>{road}</span>
	<span aria-hidden="true">·</span>
	<span>Stop {place}{free && chosen ? `: ${stop}` : ''}</span>
{/snippet}

{#if chosen && free}
	<PageHeader title={article.title} {tabTitle} {meta} actions={ways}>
		{#snippet heading()}
			<!-- the title stands where it's read later, and is written there -->
			<input
				bind:value={title}
				maxlength={120}
				autocomplete="off"
				aria-label="Title"
				placeholder={stop}
				class="-mb-px block w-xl max-w-full border-b border-dashed border-border bg-transparent font-semibold tracking-tight outline-none placeholder:text-muted-foreground/70 hover:border-muted-foreground/60 focus:border-primary"
				onkeydown={(e) => {
					if (e.key !== 'Enter' || e.isComposing) return;
					e.preventDefault();
					paper?.focus();
				}}
			/>
		{/snippet}
	</PageHeader>
{:else}
	<PageHeader title={stop} {tabTitle} {meta} actions={chosen ? ways : undefined} />
{/if}

{#if !chosen}
	{@const begun = answered.length > 0 || !!text.trim() || !!photo}
	<h2 class="text-lg leading-7 font-semibold tracking-tight">How do you want to write it?</h2>
	<ul class="mt-5 grid gap-6 md:grid-cols-2">
		{@render way(
			MessageCircleQuestionMark,
			'Answer a few questions',
			'One short question at a time. Your answers become the page.',
			byQuestions
		)}
		{@render way(
			PenLine,
			'Start with an empty page',
			'Write it your own way, with headings, lists and pictures.',
			byMyself
		)}
	</ul>
	<div class="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2">
		<Button variant="outline" href={back}>Cancel</Button>
		{#if begun}
			<p class="text-sm text-muted-foreground">What you wrote so far comes along.</p>
		{/if}
	</div>
{:else if free}
	<!-- the columns of the page as it's read, so that it stays where it was -->
	<form
		method="POST"
		aria-label="Your page"
		bind:this={form}
		class="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] 2xl:grid-cols-[minmax(0,1fr)_24rem]"
		use:enhance={send}
	>
		{@render fields()}
		<div class="min-w-0">
			<FreePage
				bind:this={paper}
				bind:text
				bind:uploading={adding}
				onsubmit={() => !empty && !adding && form?.requestSubmit()}
			/>
		</div>
		<div class="self-start lg:sticky lg:top-22">
			<div class="grid gap-2">
				<Button type="submit" disabled={pending || adding > 0 || empty}>
					{#if pending}<LoaderCircle class="animate-spin" />{/if}
					{editing ? 'Save changes' : 'Save the page'}
				</Button>
				{#if !editing && canAsk}
					<Button type="button" variant="outline" onclick={() => (chosen = false)}>
						<ArrowLeft /> Back
					</Button>
				{:else}
					<Button variant="outline" href={back}>Cancel</Button>
				{/if}
			</div>
			{@render below()}
		</div>
	</form>
{:else}
	<div class="grid items-start gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
		<form method="POST" class="lg:sticky lg:top-22" aria-label="Questions" use:enhance={send}>
			{@render fields()}

			<ol class="-ml-1 flex" aria-label="The questions">
				{#each { length: LAST + 1 }, i (i)}
					{@const filled = i === LAST ? !!photo : !!written[i].text.trim()}
					<li>
						<button
							type="button"
							class="group grid h-8 w-9 place-items-center rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
							aria-label={i === LAST
								? 'The photo'
								: `Question ${i + 1} of ${LAST}${filled ? ', answered' : ''}`}
							aria-current={at === i ? 'step' : undefined}
							onclick={() => to(i)}
						>
							<span
								class={cn(
									'h-1.5 w-7 rounded-full transition-colors',
									at === i
										? 'bg-primary'
										: filled
											? 'bg-foreground/60'
											: 'bg-border group-hover:bg-muted-foreground/50'
								)}
							></span>
						</button>
					</li>
				{/each}
			</ol>

			{#if at < LAST}
				{@const a = written[at]}
				<label
					for="answer"
					class="mt-5 block text-xl leading-8 font-semibold tracking-tight text-balance"
				>
					{askOf(a.ask)?.ask}
				</label>
				<Textarea
					id="answer"
					bind:ref={box}
					bind:value={written[at].text}
					rows={at >= 4 ? 2 : 6}
					maxlength={MOST}
					placeholder={at >= 4 ? 'One line is enough' : 'Write it as you’d tell a friend'}
					class="mt-4 max-h-[50dvh] text-base leading-7 md:text-base"
					onkeydown={(e: KeyboardEvent) => {
						if (e.key !== 'Enter' || !(e.metaKey || e.ctrlKey)) return;
						e.preventDefault();
						to(at + 1);
					}}
				/>
				{#if !a.text.trim()}
					<Button
						type="button"
						variant="ghost"
						size="sm"
						class="mt-2 -ml-2 text-muted-foreground"
						onclick={() => {
							written[at].ask = otherAsk(a.ask).id;
							void focus();
						}}
					>
						<RefreshCw /> Ask me something else
					</Button>
				{/if}
			{:else}
				<h2 class="mt-5 text-xl leading-8 font-semibold tracking-tight">A photo from the way?</h2>
				<input
					bind:this={input}
					type="file"
					hidden
					accept="image/png,image/jpeg,image/gif,image/webp"
					onchange={(e) => {
						void add(e.currentTarget.files?.[0]);
						e.currentTarget.value = '';
					}}
				/>
				{#if photo}
					<div class="relative mt-4 w-fit">
						<img
							src={resolve('/(app)/files/[id]', { id: photo })}
							alt="From the way"
							class="max-h-56 rounded-xl border"
						/>
						<Button
							type="button"
							variant="outline"
							size="icon-xs"
							class="absolute top-2 right-2"
							aria-label="Remove the photo"
							title="Remove"
							onclick={() => (photo = '')}
						>
							<X />
						</Button>
					</div>
				{:else}
					<button
						type="button"
						class="mt-4 flex h-40 w-full flex-col items-center justify-center gap-2 rounded-xl border border-dashed text-[15px] text-muted-foreground transition-colors outline-none hover:border-primary/50 hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
						disabled={uploading}
						onclick={() => input?.click()}
						ondragover={(e) => e.preventDefault()}
						ondrop={(e) => {
							e.preventDefault();
							void add(e.dataTransfer?.files[0]);
						}}
					>
						{#if uploading}<LoaderCircle class="size-5 animate-spin" /> Adding it…
						{:else}<ImagePlus class="size-5" /> Choose a photo, or drop one here{/if}
					</button>
				{/if}
			{/if}

			<div class="mt-6 flex flex-wrap items-center gap-2">
				{#if at === 0 && editing}
					<Button variant="outline" href={back}>Cancel</Button>
				{:else}
					<Button
						type="button"
						variant="outline"
						onclick={() => (at > 0 ? to(at - 1) : (chosen = false))}
					>
						<ArrowLeft /> Back
					</Button>
				{/if}
				{#if at < LAST}
					<Button type="button" onclick={() => to(at + 1)}>
						{written[at].text.trim() ? 'Next' : 'Skip'}
						<ArrowRight />
					</Button>
				{/if}
				{#if at === LAST || counts || editing}
					<Button
						type="submit"
						variant={at === LAST ? 'default' : 'outline'}
						disabled={pending || uploading || empty}
					>
						{#if pending}<LoaderCircle class="animate-spin" />{/if}
						{editing ? 'Save changes' : 'Save the page'}
					</Button>
				{/if}
			</div>
			{@render below()}
		</form>

		<div class="min-w-0">
			{#if base}
				<p class="mb-3 text-sm text-muted-foreground">
					Goes below what you’ve written, which stays as it is.
				</p>
			{/if}
			<JournalSheet
				{article}
				{stop}
				{place}
				photo={photo && resolve('/(app)/files/[id]', { id: photo })}
				onpick={pick}
			/>
		</div>
	</div>
{/if}
