<script lang="ts">
	// One question at a time, and beside it the page they become. Every question can be skipped
	// or changed for another; what's written stays in this browser until it's saved.
	import { onMount, tick } from 'svelte';
	import { enhance } from '$app/forms';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import ImagePlus from '@lucide/svelte/icons/image-plus';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import RefreshCw from '@lucide/svelte/icons/refresh-cw';
	import X from '@lucide/svelte/icons/x';
	import { toast } from 'svelte-sonner';
	import { resolve } from '$app/paths';
	import { uploadAsMarkdown } from '#lib/components/items/upload.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import {
		answersSchema,
		articleOf,
		asksFor,
		askOf,
		MOST,
		otherAsk,
		POINTS,
		proven,
		SLOTS,
		type Answer
	} from '#lib/journal.js';
	import { cn } from '#lib/utils.js';
	import JournalSheet from './JournalSheet.svelte';

	type Props = {
		/** what the unsaved text is kept under */
		draft: string;
		stop: string;
		place: number;
		answers?: Answer[];
		photoId?: string | null;
		/** where Cancel leads */
		back: string;
	};
	let { draft, stop, place, answers = [], photoId = null, back }: Props = $props();

	// made once: the page is keyed by what is written about
	// svelte-ignore state_referenced_locally
	let written = $state<Answer[]>(
		asksFor(place - 1).map((a, i) => {
			const had = answers.find((x) => SLOTS[i].asks.some((s) => s.id === x.ask));
			return had ? { ...had } : { ask: a.id, text: '' };
		})
	);
	// svelte-ignore state_referenced_locally
	let photo = $state(photoId ?? '');
	/** the question being asked; after the last one comes the photo */
	let at = $state(0);
	const LAST = SLOTS.length;

	const said = $derived(written.filter((a) => a.text.trim()));
	const article = $derived(articleOf(said, stop));
	const counts = $derived(proven(said, !!photo));

	// ---- kept in this browser until it's saved
	const key = $derived(`journal:${draft}`);
	let ready = $state(false);
	let kept = '';
	onMount(() => {
		const before = localStorage.getItem(key);
		try {
			const d = before ? (JSON.parse(before) as { written: Answer[]; photo: string }) : null;
			// questions can have changed since
			if (d && d.written.length === LAST && answersSchema.safeParse(d.written).success) {
				written = d.written;
				photo = d.photo;
				const open = written.findIndex((a) => !a.text.trim());
				at = open < 0 ? LAST : open;
			}
		} catch {
			localStorage.removeItem(key);
		}
		kept = JSON.stringify({ written, photo });
		ready = true;
		void focus();
	});
	$effect(() => {
		const now = JSON.stringify({ written, photo });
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

	let pending = $state(false);
	let error = $state('');
</script>

<div class="grid items-start gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)]">
	<form
		method="POST"
		class="lg:sticky lg:top-22"
		aria-label="Questions"
		use:enhance={() => {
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
		}}
	>
		<input type="hidden" name="answers" value={JSON.stringify(said)} />
		<input type="hidden" name="photoId" value={photo} />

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
			<label for="answer" class="mt-5 block font-hand text-2xl leading-9 font-bold text-balance">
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
			<h2 class="mt-5 font-hand text-2xl leading-9 font-bold">A photo from the way?</h2>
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
			{#if at > 0}
				<Button type="button" variant="outline" onclick={() => to(at - 1)}>
					<ArrowLeft /> Back
				</Button>
			{:else}
				<Button variant="outline" href={back}>Cancel</Button>
			{/if}
			{#if at < LAST}
				<Button type="button" onclick={() => to(at + 1)}>
					{written[at].text.trim() ? 'Next' : 'Skip'}
					<ArrowRight />
				</Button>
			{/if}
			{#if at === LAST || (said.length && answers.length)}
				<Button
					type="submit"
					variant={at === LAST ? 'default' : 'outline'}
					disabled={pending || uploading || (!said.length && !photo)}
				>
					{#if pending}<LoaderCircle class="animate-spin" />{/if} Save the page
				</Button>
			{/if}
		</div>
		{#if error}
			<p class="mt-4 text-sm font-medium text-destructive" role="alert">{error}</p>
		{/if}
		<p class="mt-5 text-sm leading-6 text-muted-foreground" aria-live="polite">
			{#if counts}
				<span class="font-medium text-foreground">{POINTS} points</span> for this stop.
			{:else}
				{POINTS} points once two answers say a little, or a photo has a few words.
			{/if}
		</p>
	</form>

	<JournalSheet
		{article}
		{stop}
		{place}
		photo={photo && resolve('/(app)/files/[id]', { id: photo })}
		onpick={pick}
	/>
</div>
