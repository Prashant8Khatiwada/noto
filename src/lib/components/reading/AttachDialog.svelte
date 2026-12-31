<script lang="ts">
	// Puts a note on a step: from the step one picks a note (or writes one), from a note the step.
	// The same list both ways; what's attached already is ticked, and a click takes it off.
	import { minutesFor } from '#lib/docs.js';
	import { wpmFor } from '#lib/components/reader/pace.svelte.js';
	import { resolve } from '$app/paths';
	import Check from '@lucide/svelte/icons/check';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import Plus from '@lucide/svelte/icons/plus';
	import NoteDialog from '#lib/components/items/NoteDialog.svelte';
	import { postItem } from '#lib/components/items/post.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Command from '#lib/components/ui/command/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import type { ReadingRow, StepChoice } from '#lib/server/repositories/reading.js';
	import { attaching } from './reading.svelte.js';

	type Row = { id: string; title: string; hint: string; on: boolean };
	let q = $state('');
	let notes = $state.raw<ReadingRow[] | null>(null);
	let steps = $state.raw<StepChoice | null>(null);
	let failed = $state(false);
	const step = $derived(attaching.step);
	const note = $derived(attaching.note);

	$effect(() => {
		if (attaching.open) return;
		q = '';
		notes = steps = null;
	});
	async function get<T>(url: string, signal: AbortSignal): Promise<T | null> {
		failed = false;
		try {
			const res = await fetch(url, { signal });
			if (!res.ok || res.redirected) throw new Error('Not now');
			return (await res.json()) as T;
		} catch {
			failed = !signal.aborted;
			return null;
		}
	}
	// notes are looked for on the server, in all of their text
	$effect(() => {
		if (!attaching.open || !step) return;
		const url = `${resolve('/(app)/reading')}?all=1&q=${encodeURIComponent(q.trim())}`;
		const stop = new AbortController();
		const look = async () => {
			const got = await get<{ notes: ReadingRow[] }>(url, stop.signal);
			if (got) notes = got.notes;
		};
		const timer = setTimeout(() => void look(), q ? 150 : 0);
		return () => {
			clearTimeout(timer);
			stop.abort();
		};
	});
	$effect(() => {
		if (!attaching.open || !note) return;
		const stop = new AbortController();
		void get<StepChoice>(`${resolve('/(app)/reading/steps')}?note=${note.id}`, stop.signal).then(
			(got) => got && (steps = got)
		);
		return () => stop.abort();
	});

	const groups = $derived.by((): { name: string; rows: Row[] }[] => {
		if (step)
			return [
				{
					name: '',
					rows: (notes ?? []).map((n) => ({
						id: n.id,
						title: n.title,
						hint: [
							`${minutesFor(n.words, wpmFor(`note:${n.id}`))} min`,
							n.project,
							n.steps.length && `on ${n.steps.map((s) => s.title).join(', ')}`
						]
							.filter(Boolean)
							.join(' · '),
						on: step.has.includes(n.id)
					}))
				}
			];
		const words = q.toLowerCase().split(/\s+/).filter(Boolean);
		return (steps?.roads ?? [])
			.map((r) => ({
				name: r.title,
				rows: r.steps
					.filter((s) => {
						const all = `${r.title} ${s.stop ?? ''} ${s.title}`.toLowerCase();
						return words.every((w) => all.includes(w));
					})
					.map((s) => ({
						id: s.id,
						title: s.title,
						hint: s.stop ?? '',
						on: !!steps?.on.includes(s.id)
					}))
			}))
			.filter((g) => g.rows.length);
	});
	const loading = $derived(!failed && (step ? !notes : !steps));

	let busy = $state(false);
	async function choose(row: Row) {
		if (busy) return;
		busy = true;
		const fields = step ? { id: row.id, node: step.id } : { id: note?.id ?? '', node: row.id };
		const where = step ? step.name : row.title;
		const ok = await postItem(
			'attach',
			{ ...fields, on: row.on ? '0' : '1' },
			row.on ? `Taken off “${where}”` : `Attached to “${where}”`
		);
		busy = false;
		if (ok) attaching.open = false;
	}

	let writing = $state(false);
	/** kept while the popup it came from closes */
	let target = $state.raw<{ id: string; threadId: string | null }>();
	function write() {
		if (!step) return;
		target = { id: step.id, threadId: step.threadId };
		attaching.open = false;
		writing = true;
	}
</script>

<Dialog.Root bind:open={attaching.open}>
	<Dialog.Content class="gap-4">
		<Dialog.Header>
			<Dialog.Title>
				{step ? 'What is there to read for it?' : 'Which step is it for?'}
			</Dialog.Title>
			<Dialog.Description class="truncate">{step?.name ?? note?.name ?? ''}</Dialog.Description>
		</Dialog.Header>
		<Command.Root shouldFilter={false} class="h-auto rounded-xl border bg-transparent p-0">
			<Command.Input
				bind:value={q}
				placeholder={step ? 'Find one of your notes' : 'Find a stop or a step'}
				aria-label={step ? 'Find a note' : 'Find a step'}
			/>
			<Command.List class="h-80 max-h-[45dvh] p-1.5">
				{#if loading}
					<div class="grid h-40 place-items-center" role="status" aria-label="Loading">
						<LoaderCircle class="size-5 animate-spin text-muted-foreground" />
					</div>
				{:else if !groups.some((g) => g.rows.length)}
					<p class="px-6 py-12 text-center text-sm text-muted-foreground">
						{#if failed}
							That did not work. Close this and try again.
						{:else if q.trim()}
							Nothing says “{q.trim()}”.
						{:else if step}
							No notes yet. Write or paste the first one.
						{:else}
							You have no roads yet.
						{/if}
					</p>
				{/if}
				{#each groups as g, i (i)}
					<Command.Group heading={g.name || undefined}>
						{#each g.rows as row (row.id)}
							<Command.Item
								value={row.id}
								onSelect={() => choose(row)}
								class="gap-3 px-3 py-2 [&>svg:last-child]:hidden"
							>
								<span class="min-w-0 flex-1">
									<span class="block truncate text-[15px] leading-6">{row.title}</span>
									{#if row.hint}
										<span class="block truncate text-xs text-muted-foreground">{row.hint}</span>
									{/if}
								</span>
								{#if row.on}
									<span class="flex shrink-0 items-center gap-1 text-xs font-medium text-primary">
										<Check class="text-primary" /> Attached
									</span>
								{/if}
							</Command.Item>
						{/each}
					</Command.Group>
				{/each}
			</Command.List>
		</Command.Root>
		{#if step}
			<Button variant="outline" onclick={write}><Plus /> Write or paste a new one</Button>
		{/if}
	</Dialog.Content>
</Dialog.Root>

<NoteDialog bind:open={writing} threadId={target?.threadId ?? null} node={target?.id} />
