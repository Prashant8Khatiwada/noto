<script lang="ts">
	// One sticky note: click the paper to write on it. Saved when you press Enter
	// or click away. Without a note it's the pad: the blank sheet on top is for the
	// next one, and the coloured flags change its paper.
	import Circle from '@lucide/svelte/icons/circle';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import FolderInput from '@lucide/svelte/icons/folder-input';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Pin from '@lucide/svelte/icons/pin';
	import X from '@lucide/svelte/icons/x';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import RichText from '#lib/components/editor/RichText.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { nextColor, noteColor, STICKY_COLORS, type StickyColor } from '#lib/sticky.js';
	import { cn } from '#lib/utils.js';
	import { timeAgo } from '#lib/utils/time.js';
	import Markdown from './Markdown.svelte';
	import { postItem } from './post.js';
	import {
		drop,
		startDrag,
		startResize,
		stick,
		sticky,
		tilt,
		toFront,
		unstick
	} from './sticky.svelte.js';
	import { deleteWithUndo } from './undo.svelte.js';

	type Note = { id: string; body: string; color: string | null; createdAt: Date };
	type Props = {
		note?: Note | null;
		projects?: { id: string; title: string }[];
		/** on the page, out of the row */
		stuck?: boolean;
		autofocus?: boolean;
		/** Escape on a blank note */
		oncancel?: () => void;
		class?: string;
		style?: string;
	};
	let {
		note = null,
		projects = [],
		stuck = false,
		autofocus = false,
		oncancel,
		class: className,
		style
	}: Props = $props();

	let card = $state<HTMLElement>();
	let editing = $state(false);
	let text = $state('');
	let blankColor = $state<StickyColor>('yellow');
	let busy = $state(false);
	const color = $derived(note ? noteColor(note.id, note.color) : blankColor);

	function edit() {
		if (!note || editing) return;
		text = note.body;
		editing = true;
	}

	async function save() {
		if (busy) return;
		const changed = text.trim() && text.trim() !== note?.body;
		if (!changed) {
			editing = false; // nothing new, or emptied by accident: keep what was there
			return;
		}
		busy = true;
		const ok = await postItem('sticky', { id: note?.id ?? '', text, color });
		busy = false;
		if (!ok) return; // still open, with the text in it
		editing = false;
		if (!note) {
			text = '';
			blankColor = nextColor(blankColor); // the next sheet is another colour
		}
	}

	function paint(c: StickyColor) {
		if (note) void run('sticky', { id: note.id, text: note.body, color: c });
		else blankColor = c;
	}

	async function run(...args: Parameters<typeof postItem>) {
		busy = true;
		await postItem(...args);
		busy = false;
	}

	// a long note fades out at the bottom instead of showing a scrollbar
	let paperText = $state<HTMLElement>();
	let more = $state(false);
	let tall = $state(0);
	function measure() {
		if (!paperText) return;
		tall = paperText.scrollHeight;
		more = paperText.scrollTop + paperText.clientHeight < paperText.scrollHeight - 6;
	}
	$effect(() => {
		void note?.body;
		if (!paperText) return;
		const seen = new ResizeObserver(measure);
		seen.observe(paperText);
		return () => seen.disconnect();
	});

	function hold(e: PointerEvent) {
		if (!note || !card) return;
		if (stuck) toFront(note.id);
		// buttons, links and the text being written keep their own clicks
		if (editing || (e.target as Element).closest('button, a, [role=menu]')) return;
		const id = note.id;
		startDrag(e, id, card, (place) => {
			const to = place.dataset.noteDrop;
			if (to === 'todo') void run('convert', { id, type: 'TODO' }, 'Now a to-do in Open loops');
			else if (to) void run('file', { id, threadId: to }, `Added to ${place.dataset.noteDropName}`);
		});
	}

	/** Escape on a note ends the writing, not the popup that may lie under it. */
	function ownEscape(el: HTMLElement) {
		const stop = (e: KeyboardEvent) => e.key === 'Escape' && e.stopPropagation();
		el.addEventListener('keydown', stop);
		return () => el.removeEventListener('keydown', stop);
	}

	function away(e: FocusEvent) {
		if (!card?.contains(e.relatedTarget as Node | null) && document.hasFocus()) void save();
	}
</script>

{#snippet swatch(c: StickyColor)}
	<span
		class={cn(
			'paper paper-chip block size-5 rounded-full ring-1 ring-black/15 dark:ring-white/25',
			c === color && 'ring-2 ring-foreground/70 dark:ring-foreground/80'
		)}
		data-paper={c}
	></span>
{/snippet}

{#snippet writing()}
	<RichText
		bind:value={text}
		label={note ? 'Edit sticky note' : 'New sticky note'}
		placeholder="Write a note…"
		autofocus={note ? true : autofocus}
		class={cn(
			'overflow-y-auto text-[17px] leading-6',
			'note-text',
			note ? (stuck ? 'max-h-[60vh] min-h-24' : 'max-h-80 min-h-24') : 'h-34'
		)}
		onsubmit={save}
		oncancel={() => {
			if (note) void save();
			else oncancel?.();
		}}
	/>
{/snippet}

<article
	bind:this={card}
	{@attach stuck ? ownEscape : null}
	class={cn(
		'group/note relative flex flex-col transition-[height,rotate,scale,box-shadow] duration-200 motion-reduce:transition-none',
		note && !editing && 'select-none md:cursor-grab md:touch-none',
		sticky.dragging && 'transition-none',
		note ? 'paper sheet' : 'isolate',
		!stuck && 'md:w-52',
		// in the row: the bottom half is under the edge of the screen until you want it
		note &&
			!stuck &&
			!editing &&
			'md:h-34 md:overflow-hidden md:focus-within:h-(--tall) md:hover:h-(--tall)',
		note && !stuck && editing && 'md:max-h-100',
		note && 'rotate-(--tilt) focus-within:rotate-0 hover:rotate-0',
		note && sticky.dragging === note.id && 'scale-103 md:cursor-grabbing',
		// see-through over a place that takes it, so you can see where it goes
		note && sticky.dragging === note.id && drop.over && 'opacity-45',
		busy && 'opacity-60',
		className
	)}
	data-paper={color}
	data-lifted={stuck || editing || undefined}
	data-sticky-note={stuck || undefined}
	style={style ??
		(note
			? `--tilt:${tilt(note.id)}deg;--tall:${Math.min(Math.max(tall + 52, 160), 400)}px`
			: undefined)}
	onpointerdown={note ? hold : undefined}
	onfocusout={note && !editing ? undefined : away}
>
	{#if note}
		{@const n = note}
		<div class="flex h-8 shrink-0 items-center gap-1 pr-1 pl-3">
			<time
				class="font-sans text-xs text-muted-foreground select-none"
				datetime={n.createdAt.toISOString()}
				title={n.createdAt.toLocaleString()}
			>
				{timeAgo(n.createdAt)}
			</time>
			<div
				class={cn(
					'ml-auto flex transition-opacity',
					!stuck &&
						'opacity-0 group-hover/note:opacity-100 focus-within:opacity-100 has-data-[state=open]:opacity-100 pointer-coarse:opacity-100'
				)}
			>
				<Button
					variant="ghost"
					size="icon-xs"
					class="text-muted-foreground max-md:hidden"
					aria-label={stuck ? 'Put back' : 'Keep on screen'}
					title={stuck ? 'Close: back with the others' : 'Keep on screen (or drag it anywhere)'}
					onclick={() => (stuck ? unstick(n.id) : stick(n.id))}
				>
					{#if stuck}<X />{:else}<Pin />{/if}
				</Button>
				<DropdownMenu.Root>
					<DropdownMenu.Trigger>
						{#snippet child({ props })}
							<Button
								{...props}
								variant="ghost"
								size="icon-xs"
								class="text-muted-foreground"
								aria-label="Note actions"
							>
								<Ellipsis />
							</Button>
						{/snippet}
					</DropdownMenu.Trigger>
					<DropdownMenu.Content align="end" class="w-52">
						<div class="flex justify-between px-1 py-0.5">
							{#each STICKY_COLORS as c (c)}
								<DropdownMenu.Item
									class="p-1.5"
									aria-label="{c[0].toUpperCase()}{c.slice(1)} paper"
									onSelect={() => paint(c)}
								>
									{@render swatch(c)}
								</DropdownMenu.Item>
							{/each}
						</div>
						<DropdownMenu.Separator />
						<DropdownMenu.Item onSelect={edit}><Pencil /> Edit</DropdownMenu.Item>
						{#if projects.length}
							<DropdownMenu.Sub>
								<DropdownMenu.SubTrigger><FolderInput /> Add to project</DropdownMenu.SubTrigger>
								<DropdownMenu.SubContent class="max-h-72 w-56 overflow-y-auto">
									{#each projects as p (p.id)}
										<DropdownMenu.Item
											onSelect={() =>
												run('file', { id: n.id, threadId: p.id }, `Added to ${p.title}`)}
										>
											<span class="truncate">{p.title}</span>
										</DropdownMenu.Item>
									{/each}
								</DropdownMenu.SubContent>
							</DropdownMenu.Sub>
						{/if}
						<DropdownMenu.Item
							onSelect={() => run('convert', { id: n.id, type: 'TODO' }, 'Now a to-do')}
						>
							<Circle /> Turn into a to-do
						</DropdownMenu.Item>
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
		</div>
		<div class="flex min-h-0 flex-1 flex-col px-4 pt-1 pb-3">
			{#if editing}
				{@render writing()}
			{:else}
				<!-- "Edit" in the menu does the same from the keyboard -->
				<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
				<div
					bind:this={paperText}
					class={cn(
						'note-text min-h-16 overflow-y-auto',
						stuck ? 'max-h-[70vh] flex-1' : 'max-md:max-h-60 md:h-(--text)'
					)}
					style="--text:{Math.min(Math.max(tall, 108), 348)}px"
					data-more={more || undefined}
					onscroll={measure}
					onclick={edit}
				>
					<Markdown text={n.body} class="text-[17px] leading-6" />
				</div>
			{/if}
		</div>
		{#if stuck}
			<!-- pull the free corner to make the note bigger -->
			<!-- svelte-ignore a11y_no_static_element_interactions -->
			<span
				class="absolute right-0 bottom-0 size-6 cursor-nwse-resize touch-none"
				title="Pull to resize"
				onpointerdown={(e) => {
					e.stopPropagation();
					if (card) startResize(e, n.id, card);
				}}
			></span>
		{/if}
	{:else}
		<!-- the rest of the pad, under this sheet -->
		<span
			class="paper absolute inset-0 -z-10 translate-x-1 translate-y-0.5 rotate-1 rounded-xs brightness-90"
			data-paper={color}
			aria-hidden="true"
		></span>
		<div class="absolute -top-5 right-3 -z-10 flex gap-1.5">
			{#each STICKY_COLORS as c (c)}
				<button
					type="button"
					class={cn(
						'paper paper-chip h-7 w-6 rounded-t-xs transition-transform hover:-translate-y-1 focus-visible:-translate-y-1 focus-visible:outline-2 focus-visible:outline-primary',
						c === color && '-translate-y-1.5'
					)}
					data-paper={c}
					aria-label="{c[0].toUpperCase()}{c.slice(1)} paper"
					title="{c[0].toUpperCase()}{c.slice(1)} paper"
					aria-pressed={c === color}
					onclick={() => paint(c)}
				></button>
			{/each}
		</div>
		<div class="paper sheet" data-paper={color}>
			<div class="px-4 pt-9">{@render writing()}</div>
			<p class="h-8 px-4 text-right font-sans text-xs leading-6 text-muted-foreground">
				{#if text.trim()}↵ keep{/if}
			</p>
		</div>
	{/if}
</article>
