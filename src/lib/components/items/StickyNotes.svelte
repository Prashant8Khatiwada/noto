<script lang="ts">
	// Sticky notes: a row of paper notes along the bottom of the screen, tucked
	// under its edge. Point at one and it slides up. It isn't a popup: the page
	// keeps working, and the notes stay as you move around. Drag one up and it
	// sticks to the page, on every page. On a phone they fill the screen like a wall.
	import { onMount } from 'svelte';
	import X from '@lucide/svelte/icons/x';
	import { flip } from 'svelte/animate';
	import { fly } from 'svelte/transition';
	import { ui } from '#lib/components/app/ui-state.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import StickyCard from './StickyCard.svelte';
	import { loadSticky, NOTE_WIDTH, saveOpen, sticky, tilt } from './sticky.svelte.js';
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
	const inRow = $derived(notes.filter((n) => !onPage.some((s) => s.id === n.id)));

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

	let row = $state<HTMLElement>();
	function onkeydown(e: KeyboardEvent) {
		if (e.key !== 'Escape' || e.defaultPrevented || !ui.notes) return;
		const at = document.activeElement;
		if (at === document.body || row?.contains(at)) ui.notes = false;
	}
</script>

<svelte:window {onkeydown} />

{#if ui.notes}
	<aside
		bind:this={row}
		aria-label="Sticky notes"
		class="pointer-events-none fixed right-0 bottom-0 left-0 z-40 max-md:pointer-events-auto max-md:top-0 max-md:overflow-y-auto max-md:bg-background md:left-60"
		transition:fly={{ y: 160, duration: 220 }}
	>
		<!-- the page fades out under the notes, so its text never runs into theirs -->
		<div
			class="absolute inset-x-0 bottom-0 h-80 bg-linear-to-t from-background from-45% via-background/85 via-70% to-transparent max-md:hidden"
			aria-hidden="true"
		></div>
		<Button
			variant="ghost"
			size="icon-sm"
			class="pointer-events-auto absolute top-4 right-4 z-10 bg-background text-muted-foreground md:top-auto md:bottom-4"
			aria-label="Close sticky notes"
			title="Put the notes away (⌘J)"
			onclick={() => (ui.notes = false)}
		>
			<X />
		</Button>
		<div
			class="relative flex h-78 [scrollbar-width:none] items-end gap-5 overflow-x-auto overflow-y-hidden px-10 max-md:grid max-md:h-auto max-md:grid-cols-2 max-md:items-start max-md:gap-4 max-md:overflow-visible max-md:px-5 max-md:pt-18 max-md:pb-10 md:mr-14"
		>
			<StickyCard
				autofocus={!restored}
				oncancel={() => (ui.notes = false)}
				class="pointer-events-auto shrink-0 max-md:col-span-2"
			/>
			{#each inRow as note (note.id)}
				<div class="pointer-events-auto shrink-0" animate:flip={{ duration: 200 }}>
					<StickyCard {note} {projects} />
				</div>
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
		style="width:{NOTE_WIDTH}px;left:min({s.x}px,calc(100vw - {NOTE_WIDTH}px));top:min({s.y}px,calc(100vh - 5rem));--tilt:{tilt(
			s.id
		)}deg"
	/>
{/each}
