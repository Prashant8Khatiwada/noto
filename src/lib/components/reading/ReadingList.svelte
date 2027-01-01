<script lang="ts">
	// Under Notes: everything long enough to sit down for, and what's attached to a step. Only how
	// each begins; a click opens it in the reader.
	import { minutesFor } from '#lib/docs.js';
	import { wpmFor } from '#lib/components/reader/pace.svelte.js';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import RoadmapIcon from '#lib/components/app/icons/RoadmapIcon.svelte';
	import Paperclip from '@lucide/svelte/icons/paperclip';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { ui } from '#lib/components/app/ui-state.svelte.js';
	import { deleteWithUndo, isHidden } from '#lib/components/items/undo.svelte.js';
	import NoteDialog from '#lib/components/items/NoteDialog.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import type { ReadingRow } from '#lib/server/repositories/reading.js';
	import { reader } from '#lib/components/reader/reader.svelte.js';
	import { marks } from '#lib/components/reader/marks.svelte.js';
	import { progress, spent } from '#lib/reading-clock.js';
	import { editNote, openNote, stepForNote } from './reading.svelte.js';

	type Props = {
		find: string;
		/** changes whenever the page's data does: then this is looked up again */
		fresh: unknown;
		count?: number;
	};
	let { find, fresh, count = $bindable() }: Props = $props();

	type Row = ReadingRow & { marks: number; seconds: number; times: number; took: number };
	let notes = $state.raw<Row[] | null>(null);
	let week = $state(0);
	let failed = $state(false);
	$effect(() => {
		void fresh;
		// closed the reader: it may have been read, or marked
		void marks.saved;
		if (reader.open) return;
		const stop = new AbortController();
		fetch(resolve('/(app)/reading'), { signal: stop.signal })
			.then(async (res) => {
				if (!res.ok || res.redirected) throw new Error('Not now');
				const got = (await res.json()) as { notes: Row[]; week: number };
				notes = got.notes;
				week = got.week;
				failed = false;
			})
			.catch(() => (failed = !stop.signal.aborted));
		return () => stop.abort();
	});
	const there = $derived((notes ?? []).filter((n) => !isHidden(n.id)));
	$effect(() => {
		if (notes) count = there.length;
	});
	const shown = $derived.by(() => {
		const q = find.trim().toLowerCase();
		return there.filter((n) =>
			[n.title, n.begins, n.project, ...n.steps.flatMap((s) => [s.title, s.road])]
				.join(' ')
				.toLowerCase()
				.includes(q)
		);
	});
	let adding = $state(false);
	function go(path: string) {
		// on a phone the board covers the page
		if (matchMedia('(max-width: 767px)').matches) ui.notes = false;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the app's own address
		void goto(path);
	}
</script>

<Button variant="outline" class="mb-5 w-full" onclick={() => (adding = true)}>
	<Plus /> Add something to read
</Button>
{#if spent(week)}
	<p class="mb-3 text-sm text-muted-foreground">You read for {spent(week)} in the last 7 days.</p>
{/if}
{#if shown.length}
	<ul class="grid gap-3">
		{#each shown as n (n.id)}
			<li
				class="group/row relative rounded-xl border bg-card p-4 transition-colors hover:border-primary/40"
			>
				<div class="flex items-start gap-3">
					<BookOpen class="mt-1 size-4 shrink-0 text-primary" aria-hidden="true" />
					<div class="min-w-0 flex-1">
						<!-- the whole card opens it; the menu and the steps are above that -->
						<button
							type="button"
							class="block w-full text-left text-[15px] leading-6 font-medium wrap-anywhere outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
							onclick={() => openNote(n.id)}
						>
							{n.title}
						</button>
						<p class="text-xs leading-5 text-muted-foreground">
							{[
								n.times && n.seconds < 1
									? ['Finished', spent(n.took)].filter(Boolean).join(' in ')
									: progress(n.seconds, minutesFor(n.words, wpmFor(`note:${n.id}`))),
								n.marks && `${n.marks} ${n.marks === 1 ? 'mark' : 'marks'}`,
								n.project
							]
								.filter(Boolean)
								.join(' · ')}
						</p>
					</div>
					<DropdownMenu.Root>
						<DropdownMenu.Trigger>
							{#snippet child({ props })}
								<Button
									{...props}
									variant="ghost"
									size="icon-xs"
									class="relative z-10 -mt-0.5 -mr-1.5 text-muted-foreground"
									aria-label="More for {n.title}"
								>
									<Ellipsis />
								</Button>
							{/snippet}
						</DropdownMenu.Trigger>
						<DropdownMenu.Content align="end" class="w-52">
							<DropdownMenu.Item onSelect={() => stepForNote(n.id, n.title)}>
								<Paperclip /> Attach to a step…
							</DropdownMenu.Item>
							<DropdownMenu.Item onSelect={() => editNote(n.id)}><Pencil /> Edit</DropdownMenu.Item>
							<DropdownMenu.Separator />
							<DropdownMenu.Item
								variant="destructive"
								onSelect={() => deleteWithUndo(n.id, 'Note deleted')}
							>
								<Trash2 /> Delete
							</DropdownMenu.Item>
						</DropdownMenu.Content>
					</DropdownMenu.Root>
				</div>
				{#if n.begins}
					<p class="mt-2 line-clamp-2 text-sm leading-6 text-muted-foreground">{n.begins}</p>
				{/if}
				<div class="relative z-10 mt-3 flex w-fit max-w-full flex-wrap gap-x-4 gap-y-1.5">
					{#each n.steps as s (s.id)}
						<button
							type="button"
							class="flex max-w-full items-center gap-1.5 rounded-sm text-sm text-primary outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
							title="{s.title}, on {s.road}"
							onclick={() => go(s.path)}
						>
							<RoadmapIcon class="size-3.5 shrink-0" aria-hidden="true" />
							<span class="truncate">{s.road} › {s.title}</span>
						</button>
					{:else}
						<Button
							variant="outline"
							size="xs"
							aria-label="Attach {n.title} to a step"
							onclick={() => stepForNote(n.id, n.title)}
						>
							<Paperclip /> Attach to a step
						</Button>
					{/each}
				</div>
			</li>
		{/each}
	</ul>
{:else if !notes && !failed}
	<div class="grid h-40 place-items-center" role="status" aria-label="Loading">
		<LoaderCircle class="size-5 animate-spin text-muted-foreground" />
	</div>
{:else}
	<p class="py-8 text-center text-sm leading-6 text-muted-foreground">
		{#if failed}That did not work. Close the board and open it again.
		{:else if find.trim()}Nothing to read says “{find}”.
		{:else}Articles and docs you paste wait here. Attach one to the step of a road it’s for.{/if}
	</p>
{/if}

<NoteDialog bind:open={adding} />
