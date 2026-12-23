<script lang="ts">
	// Sticky notes: a strip of coloured notes beside the page (over it on smaller
	// screens). It isn't a popup: the page keeps working, and it stays as you move
	// around. A note dragged off the strip stays on the screen, on every page.
	import { onMount } from 'svelte';
	import X from '@lucide/svelte/icons/x';
	import { ui } from '#lib/components/app/ui-state.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import StickyCard from './StickyCard.svelte';
	import { loadSticky, NOTE_WIDTH, saveOpen, sticky } from './sticky.svelte.js';
	import { isHidden } from './undo.svelte.js';

	type Note = { id: string; body: string; color: string | null; createdAt: Date };
	let { notes: all, projects }: { notes: Note[]; projects: { id: string; title: string }[] } =
		$props();

	const notes = $derived(all.filter((n) => !isHidden(n.id)));
	const onPage = $derived(
		sticky.stuck.flatMap((s) => {
			const note = notes.find((n) => n.id === s.id);
			return note ? [{ ...s, note }] : [];
		})
	);
	const onStrip = $derived(notes.filter((n) => !onPage.some((s) => s.id === n.id)));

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
		if (!open) restored = false;
	});

	let strip = $state<HTMLElement>();
	function onkeydown(e: KeyboardEvent) {
		if (e.key !== 'Escape' || e.defaultPrevented || !ui.notes) return;
		const at = document.activeElement;
		if (at === document.body || strip?.contains(at)) ui.notes = false;
	}
</script>

<svelte:window {onkeydown} />

{#if ui.notes}
	<aside
		bind:this={strip}
		id="sticky-strip"
		aria-label="Sticky notes"
		class="fixed inset-y-0 right-0 z-40 flex w-80 max-w-full flex-col border-l bg-background shadow-2xl max-sm:w-full xl:sticky xl:top-0 xl:z-20 xl:h-screen xl:w-72 xl:shrink-0 xl:shadow-none"
	>
		<div class="flex h-14 shrink-0 items-center border-b pr-3 pl-4">
			<h2 class="text-sm font-semibold">
				Sticky notes
				<span class="ml-1 font-normal text-muted-foreground tabular-nums">{notes.length}</span>
			</h2>
			<Button
				variant="ghost"
				size="icon-sm"
				class="ml-auto text-muted-foreground"
				aria-label="Close sticky notes"
				title="Close (⌘J)"
				onclick={() => (ui.notes = false)}
			>
				<X />
			</Button>
		</div>
		<div class="grid min-h-0 flex-1 content-start gap-3 overflow-y-auto p-4">
			<StickyCard autofocus={!restored} oncancel={() => (ui.notes = false)} />
			{#each onStrip as note (note.id)}
				<StickyCard {note} {projects} />
			{/each}
		</div>
	</aside>
{/if}

{#each onPage as s (s.id)}
	<StickyCard
		note={s.note}
		{projects}
		stuck
		class="fixed z-40 max-md:hidden"
		style="width:{NOTE_WIDTH}px;left:min({s.x}px,calc(100vw - {NOTE_WIDTH}px));top:min({s.y}px,calc(100vh - 5rem))"
	/>
{/each}
