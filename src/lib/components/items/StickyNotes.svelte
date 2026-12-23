<script lang="ts">
	// Sticky notes: a row of paper notes along the bottom of the screen, tucked
	// under its edge. Point at one and it slides up. It isn't a popup: the page
	// keeps working, and the notes stay as you move around. Drag one up and it
	// sticks to the screen, on every page and over popups, until you close it. On a phone they fill the screen like a wall.
	import { onMount } from 'svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import X from '@lucide/svelte/icons/x';
	import { flip } from 'svelte/animate';
	import { fly } from 'svelte/transition';
	import { ui } from '#lib/components/app/ui-state.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { cn } from '#lib/utils.js';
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

	// many notes: the wheel moves the row, and the arrows show there is more
	let rail = $state<HTMLElement>();
	let more = $state({ left: false, right: false });
	function measure() {
		if (!rail) return;
		more.left = rail.scrollLeft > 8;
		more.right = rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 8;
	}
	$effect(() => {
		void inRow.length;
		if (!rail) return;
		measure();
		const seen = new ResizeObserver(measure);
		seen.observe(rail);
		return () => seen.disconnect();
	});
	function wheel(e: WheelEvent) {
		if (!rail || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
		// a long note scrolls its own text first
		const text = (e.target as Element).closest<HTMLElement>('.note-text');
		if (text && text.scrollHeight > text.clientHeight + 1) return;
		if (rail.scrollWidth > rail.clientWidth) {
			e.preventDefault();
			rail.scrollLeft += e.deltaY;
		}
	}
	const slide = (by: number) =>
		rail?.scrollBy({ left: by * rail.clientWidth * 0.7, behavior: 'smooth' });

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
		{#each [{ by: -1, on: more.left, icon: ChevronLeft, label: 'Earlier notes', at: 'left-1' }, { by: 1, on: more.right, icon: ChevronRight, label: 'More notes', at: 'right-3.5' }] as a (a.by)}
			{#if a.on}
				<Button
					variant="outline"
					size="icon-sm"
					class={cn(
						'pointer-events-auto absolute bottom-16 z-10 rounded-full shadow-md max-md:hidden',
						a.at
					)}
					aria-label={a.label}
					title={a.label}
					onclick={() => slide(a.by)}
				>
					<a.icon />
				</Button>
			{/if}
		{/each}
		<div
			bind:this={rail}
			onscroll={measure}
			onwheel={wheel}
			class="relative flex h-112 [scrollbar-width:none] items-end gap-5 overflow-x-auto overflow-y-hidden px-10 max-md:grid max-md:h-auto max-md:grid-cols-2 max-md:items-start max-md:gap-4 max-md:overflow-visible max-md:px-5 max-md:pt-18 max-md:pb-10 md:mr-14"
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
		class="pointer-events-auto fixed z-[60] max-md:hidden"
		style="width:{s.w ?? NOTE_WIDTH}px;{s.h
			? `height:${s.h}px;`
			: ''}left:min({s.x}px,calc(100vw - {NOTE_WIDTH}px));top:min({s.y}px,calc(100vh - 5rem));--tilt:{tilt(
			s.id
		)}deg"
	/>
{/each}
