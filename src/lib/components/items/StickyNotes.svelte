<script lang="ts">
	// Sticky notes: a board that slides in over the right edge of the screen. The page
	// under it doesn't move or dim, and can still be used. Notes hang on it in columns, whole, and it scrolls one way: down. Drag one
	// off and it sticks to the screen, on every page and over popups, until you
	// close it. On a phone the board fills the screen.
	import { onMount } from 'svelte';
	import Search from '@lucide/svelte/icons/search';
	import X from '@lucide/svelte/icons/x';
	import { fly } from 'svelte/transition';
	import { ui } from '#lib/components/app/ui-state.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { cn } from '#lib/utils.js';
	import ReadingList from '#lib/components/reading/ReadingList.svelte';
	import StickyCard from './StickyCard.svelte';
	import {
		BOARD,
		drop,
		follow,
		loadSticky,
		NOTE_WIDTH,
		saveOpen,
		setWidth,
		sticky
	} from './sticky.svelte.js';
	import { isHidden } from './undo.svelte.js';
	import { onBlank } from './writing.svelte.js';

	type Note = { id: string; body: string; color: string | null; createdAt: Date };
	let { notes: all, projects }: { notes: Note[]; projects: { id: string; title: string }[] } =
		$props();

	const notes = $derived(all.filter((n) => !isHidden(n.id) && !onBlank.has(n.id)));
	const onScreen = $derived(
		sticky.stuck.flatMap((s) => {
			const note = notes.find((n) => n.id === s.id);
			return note ? [{ ...s, note }] : [];
		})
	);
	const onBoard = $derived(notes.filter((n) => !onScreen.some((s) => s.id === n.id)));

	let find = $state('');
	/** what hangs on the board, or what there is to read */
	let side = $state<'notes' | 'reading'>('notes');
	let toRead = $state<number>();
	const found = $derived(
		onBoard.filter((n) => n.body.toLowerCase().includes(find.trim().toLowerCase()))
	);
	let inner = $state(0);
	const columns = $derived.by(() => {
		const n = Math.max(1, Math.floor((inner + 16) / (NOTE_WIDTH - 16)));
		// counted from the oldest: a new note doesn't send the others to another column
		return Array.from({ length: n }, (_, c) =>
			found.filter((_, i) => (found.length - 1 - i) % n === n - 1 - c)
		);
	});

	// left open last time: open again, but don't take the cursor
	let restored = $state(false);
	let ready = $state(false);
	onMount(() => {
		if (loadSticky()) {
			restored = true;
			ui.notes = true;
		}
		ready = true;
	});
	$effect(() => {
		const open = ui.notes;
		if (!ready) return;
		saveOpen(open);
		if (!open) {
			restored = false;
			find = '';
		}
	});

	let board = $state<HTMLElement>();
	function onkeydown(e: KeyboardEvent) {
		if (e.key !== 'Escape' || e.defaultPrevented || !ui.notes) return;
		const at = document.activeElement;
		if (at === document.body || board?.contains(at)) ui.notes = false;
	}

	/** Pull the board's edge for more or fewer columns. */
	function pull(e: PointerEvent) {
		if (e.button !== 0) return;
		e.preventDefault();
		follow(
			(m) => setWidth(innerWidth - m.clientX),
			() => {}
		);
	}
</script>

<svelte:window {onkeydown} />

{#if ui.notes}
	<aside
		bind:this={board}
		aria-label="Sticky notes"
		class={cn(
			'fixed inset-y-0 right-0 z-40 flex w-full flex-col border-l bg-sidebar transition-colors md:w-(--board) md:shadow-2xl',
			drop.board && 'border-l-2 border-primary bg-sidebar-accent'
		)}
		style="--board:{sticky.width}px"
		transition:fly={{ x: 120, duration: 180 }}
	>
		<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
		<div
			role="separator"
			aria-orientation="vertical"
			aria-label="Width of the board"
			aria-valuenow={sticky.width}
			aria-valuemin={BOARD.min}
			aria-valuemax={BOARD.max}
			tabindex="0"
			title="Pull to make the board wider"
			class="absolute inset-y-0 -left-1.5 z-10 w-3 cursor-ew-resize touch-none outline-none after:absolute after:inset-y-0 after:left-1.5 after:w-px after:transition-colors hover:after:bg-primary focus-visible:after:w-0.5 focus-visible:after:bg-primary max-md:hidden"
			onpointerdown={pull}
			onkeydown={(e) => {
				if (e.key === 'ArrowLeft') setWidth(sticky.width + 40);
				else if (e.key === 'ArrowRight') setWidth(sticky.width - 40);
			}}
		></div>

		<header class="flex h-14 shrink-0 items-center gap-3 pr-3 pl-5">
			<div class="flex h-full gap-5" role="tablist" aria-label="Notes">
				{#each [{ id: 'notes', label: 'Notes', n: notes.length }, { id: 'reading', label: 'Reading', n: toRead }] as const as t (t.id)}
					<button
						type="button"
						role="tab"
						aria-selected={side === t.id}
						class={cn(
							'flex items-center gap-2 border-b-2 text-[15px] transition-colors outline-none focus-visible:text-primary',
							side === t.id
								? 'border-primary font-semibold'
								: 'border-transparent text-muted-foreground hover:text-foreground'
						)}
						onclick={() => {
							side = t.id;
							find = '';
						}}
					>
						{t.label}
						{#if t.n}
							<span class="text-xs font-normal text-muted-foreground tabular-nums">{t.n}</span>
						{/if}
					</button>
				{/each}
			</div>
			<div class="ml-auto flex items-center gap-1">
				{#if find || (side === 'notes' ? onBoard.length : (toRead ?? 0)) > 5}
					<label
						class="flex h-8 w-36 items-center gap-2 rounded-lg px-2.5 text-sm text-muted-foreground transition-colors focus-within:bg-background hover:bg-background"
					>
						<Search class="size-4 shrink-0" />
						<input
							bind:value={find}
							aria-label="Find a note"
							placeholder="Find a note"
							class="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground"
							onkeydown={(e) => {
								if (e.key === 'Escape' && find) {
									e.preventDefault();
									find = '';
								}
							}}
						/>
					</label>
				{/if}
				<Button
					variant="ghost"
					size="icon-sm"
					class="text-muted-foreground"
					aria-label="Close sticky notes"
					title="Put the board away (⌘J)"
					onclick={() => (ui.notes = false)}
				>
					<X />
				</Button>
			</div>
		</header>

		<div class="flex-1 [scrollbar-width:thin] overflow-x-hidden overflow-y-auto overscroll-contain">
			<div class={cn('px-5 pt-4 pb-12', side === 'notes' && 'hidden')}>
				<!-- also there behind the notes, so its number is known -->
				<ReadingList bind:count={toRead} {find} fresh={all} />
			</div>
			<div class={cn('px-5 pt-4 pb-12', side === 'reading' && 'hidden')}>
				<StickyCard autofocus={!restored} oncancel={() => (ui.notes = false)} class="mb-6" />
				<div bind:clientWidth={inner} class="flex items-start gap-4">
					{#each columns as column, c (c)}
						<div class="grid min-w-0 flex-1 gap-4">
							{#each column as note (note.id)}
								<StickyCard {note} {projects} />
							{/each}
						</div>
					{/each}
				</div>
				{#if find && !found.length}
					<p class="py-8 text-center text-sm text-muted-foreground">No note says “{find}”.</p>
				{:else if !notes.length}
					<p class="py-8 text-center text-sm text-muted-foreground">
						Your notes hang here. Drag one onto the page to keep it in sight.
					</p>
				{/if}
			</div>
		</div>
	</aside>
{/if}

{#each onScreen as s (s.id)}
	{@const width = s.w ?? NOTE_WIDTH}
	<StickyCard
		note={s.note}
		{projects}
		stuck
		rolled={s.rolled}
		class="pointer-events-auto fixed z-[60] max-md:hidden"
		style="width:{width}px;{s.h && !s.rolled
			? `height:${s.h}px;`
			: ''}left:min({s.x}px,calc(100vw - {width}px));top:min({s.y}px,calc(100vh - 5rem))"
	/>
{/each}
