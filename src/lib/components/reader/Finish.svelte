<script lang="ts">
	// "Done" at the end of a text: how it went, and only with "Yes" is it finished.
	import BookmarkIcon from '@lucide/svelte/icons/bookmark';
	import Clock from '@lucide/svelte/icons/clock';
	import Gauge from '@lucide/svelte/icons/gauge';
	import Highlighter from '@lucide/svelte/icons/highlighter';
	import { deserialize } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import NotebookPen from '@lucide/svelte/icons/notebook-pen';
	import { resolve } from '$app/paths';
	import { toast } from 'svelte-sonner';
	import { postRoad } from '#lib/components/roadmap/post.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { spent } from '#lib/reading-clock.js';
	import type { Finishing, StepToTick } from '#lib/server/repositories/marks.js';
	import { finishRead, marks } from './marks.svelte.js';

	type Props = {
		open: boolean;
		doc: string;
		title: string;
		/** this time, in seconds */
		seconds: number;
		/** how long it was thought to take; 0 = not known */
		minutes: number;
		words: number;
		style?: string;
		/** the clock stops and what it has is saved */
		stop: () => Promise<void>;
		onfinished: () => void;
	};
	let {
		open = $bindable(),
		doc,
		title,
		seconds,
		minutes,
		words,
		style,
		stop,
		onfinished
	}: Props = $props();

	let steps = $state.raw<StepToTick[]>([]);
	let picked = $state<string[]>([]);
	let busy = $state(false);
	/** once it's saved: how long it took, and a stop to write about */
	let finished = $state.raw<{ took: string; stop: string | null } | null>(null);
	let learned = $state('');

	async function ask(signal?: AbortSignal): Promise<Finishing> {
		const url = `${resolve('/(app)/reading/finish')}?doc=${encodeURIComponent(doc)}`;
		const res = await fetch(url, { signal });
		if (!res.ok || res.redirected) throw new Error('Not now');
		return (await res.json()) as Finishing;
	}
	$effect(() => {
		if (!open) return;
		steps = [];
		picked = [];
		finished = null;
		learned = '';
		const gone = new AbortController();
		ask(gone.signal)
			.then((had) => (steps = had.steps))
			// it can be finished without them
			.catch(() => {});
		return () => gone.abort();
	});

	const took = $derived(spent(seconds) || (seconds >= 1 ? 'Under a minute' : ''));
	const off = $derived(minutes - Math.floor(seconds / 60));
	const wpm = $derived(seconds >= 60 ? Math.round((words / seconds) * 60) : 0);
	const count = (kind: string) => marks.list.filter((m) => m.kind === kind).length;
	const some = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`;
	const facts = $derived(
		[
			// skimmed, or left lying: that's no pace
			wpm >= 40 && wpm <= 700 && { icon: Gauge, says: `${wpm} words a minute` },
			count('HIGHLIGHT') && { icon: Highlighter, says: some(count('HIGHLIGHT'), 'highlight') },
			count('BOOKMARK') && { icon: BookmarkIcon, says: some(count('BOOKMARK'), 'bookmark') },
			marks.times && {
				icon: Clock,
				says: `Read ${marks.times === 1 ? 'once' : `${marks.times} times`} before`
			}
		].filter((f) => !!f)
	);

	async function yes() {
		busy = true;
		// it starts at 0 again once it's saved
		const all = seconds >= 60 ? spent(seconds) : '';
		try {
			await stop();
			await finishRead(doc, title);
		} catch {
			busy = false;
			toast.error('That could not be saved. Try again.');
			return;
		}
		for (const s of steps.filter((x) => picked.includes(x.id)))
			await postRoad(s.path, 'tick', { node: s.id, on: '1' });
		// a stop may be done with that
		const now = await ask().catch(() => null);
		finished = { took: all, stop: now?.stop ?? null };
		busy = false;
	}
	function leave() {
		open = false;
		onfinished();
	}
	async function saveLearned(e: SubmitEvent) {
		e.preventDefault();
		if (!learned.trim()) return;
		busy = true;
		const form = new FormData();
		form.set('id', '');
		form.set('color', 'green');
		form.set('text', `# Learned from ${title}\n\n${learned.trim()}`);
		try {
			const res = await fetch(`${resolve('/(app)/items')}?/sticky`, {
				method: 'POST',
				body: form,
				headers: { 'x-sveltekit-action': 'true' }
			});
			if (deserialize(await res.text()).type !== 'success') throw new Error('Not saved');
			await invalidateAll();
			toast.success('Saved in your sticky notes');
			leave();
		} catch {
			toast.error('That could not be saved. Try again.');
		} finally {
			busy = false;
		}
	}
</script>

<Dialog.Root
	bind:open={
		() => open,
		(v) => {
			if (!v && finished) leave();
			else open = v;
		}
	}
>
	<Dialog.Content class="gap-5" {style} data-finish>
		{#if finished}
			<Dialog.Header>
				<Dialog.Title>{finished.took ? `Finished in ${finished.took}` : 'Finished'}</Dialog.Title>
				<Dialog.Description class="truncate">{title}</Dialog.Description>
			</Dialog.Header>
			{#if finished.stop}
				<Dialog.Footer>
					<Button variant="outline" onclick={leave}>Close</Button>
					<Button href="{resolve('/(app)/journal/new')}?stop={finished.stop}" onclick={leave}>
						<NotebookPen /> Write what you learned
					</Button>
				</Dialog.Footer>
			{:else}
				<form class="grid gap-5" onsubmit={saveLearned}>
					<div class="grid gap-2">
						<label for="learned" class="text-sm font-medium">What did you learn?</label>
						<Textarea id="learned" bind:value={learned} rows={4} maxlength={5000} />
					</div>
					<Dialog.Footer>
						<Button variant="outline" onclick={leave}>Skip</Button>
						<Button type="submit" disabled={busy || !learned.trim()}>Save as a note</Button>
					</Dialog.Footer>
				</form>
			{/if}
		{:else}
			<Dialog.Header>
				<Dialog.Title>Finished reading?</Dialog.Title>
				<Dialog.Description class="truncate">{title}</Dialog.Description>
			</Dialog.Header>
			<div class="rounded-xl border bg-muted/40 px-5 py-4">
				{#if took}
					<p class="text-2xl font-semibold tracking-tight">{took}</p>
					{#if minutes}
						<p class="mt-1 text-sm leading-6 text-muted-foreground">
							{#if !off}Just the {minutes} min it was thought to take
							{:else}{Math.abs(off)} min {off > 0 ? 'less' : 'more'} than the {minutes} min it was thought
								to take{/if}
						</p>
					{/if}
				{:else}
					<p class="text-sm leading-6 text-muted-foreground">
						The time wasn’t counted, as you didn’t press “Start reading”.
					</p>
				{/if}
				{#if facts.length}
					<ul class="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-sm leading-6">
						{#each facts as f (f.says)}
							<li class="flex items-center gap-2">
								<f.icon class="size-4 text-muted-foreground" aria-hidden="true" />{f.says}
							</li>
						{/each}
					</ul>
				{/if}
			</div>
			{#if steps.length}
				<fieldset class="grid gap-2">
					<legend class="mb-2 text-sm font-medium">Is this done with it?</legend>
					{#each steps as s (s.id)}
						<label class="flex items-start gap-3 text-[15px] leading-6">
							<Checkbox
								class="mt-1"
								bind:checked={
									() => picked.includes(s.id),
									(v) => (picked = v ? [...picked, s.id] : picked.filter((x) => x !== s.id))
								}
							/>
							<span class="min-w-0 wrap-anywhere">
								{s.title} <span class="text-sm text-muted-foreground">{s.road}</span>
							</span>
						</label>
					{/each}
				</fieldset>
			{/if}
			<Dialog.Footer>
				<Button variant="outline" onclick={() => (open = false)}>Not yet</Button>
				<Button disabled={busy} onclick={yes}>Yes, finished</Button>
			</Dialog.Footer>
		{/if}
	</Dialog.Content>
</Dialog.Root>
