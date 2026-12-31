<script lang="ts">
	// One sticky note. Click it and write where you clicked: Enter is a new line,
	// and it saves by itself. Without a note it is the blank sheet for the next one.
	import { untrack } from 'svelte';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import ChevronUp from '@lucide/svelte/icons/chevron-up';
	import Circle from '@lucide/svelte/icons/circle';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import FolderInput from '@lucide/svelte/icons/folder-input';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Paperclip from '@lucide/svelte/icons/paperclip';
	import Pin from '@lucide/svelte/icons/pin';
	import X from '@lucide/svelte/icons/x';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import RichText from '#lib/components/editor/RichText.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { nextColor, noteColor, STICKY_COLORS, type StickyColor } from '#lib/sticky.js';
	import { minutesToRead } from '#lib/components/reader/pace.svelte.js';
	import { cn } from '#lib/utils.js';
	import { timeAgo } from '#lib/utils/time.js';
	import NoteBody from './NoteBody.svelte';
	import { toast } from 'svelte-sonner';
	import { beginning, isLong } from '#lib/docs.js';
	import { read } from '#lib/components/reader/reader.svelte.js';
	import { stepForNote } from '#lib/components/reading/reading.svelte.js';
	import { noteLabel, splitNote } from '#lib/reference.js';
	import { postItem } from './post.js';
	import {
		drop,
		roll,
		startDrag,
		startResize,
		stick,
		sticky,
		toFront,
		unstick
	} from './sticky.svelte.js';
	import { deleteWithUndo } from './undo.svelte.js';
	import { pressed, Writing, written } from './writing.svelte.js';

	type Note = { id: string; body: string; color: string | null; createdAt: Date };
	type Props = {
		note?: Note | null;
		projects?: { id: string; title: string }[];
		/** on the screen, off the board */
		stuck?: boolean;
		/** a stuck note showing only its first line */
		rolled?: boolean;
		autofocus?: boolean;
		/** Escape on an empty blank sheet */
		oncancel?: () => void;
		class?: string;
		style?: string;
	};
	let {
		note = null,
		projects = [],
		stuck = false,
		rolled = false,
		autofocus = false,
		oncancel,
		class: className,
		style
	}: Props = $props();

	let card = $state<HTMLElement>();
	let blankColor = $state<StickyColor>('yellow');
	// what this card is writing right now; the blank sheet starts one at the first letter
	let pen = $state.raw<Writing | null>(null);
	let text = $state('');
	let caret = $state.raw<{ x: number; y: number }>();
	let busy = $state(false);

	const own = $derived(note && written.get(note.id));
	const body = $derived(own?.text ?? note?.body ?? '');
	const color = $derived(own?.color ?? (note ? noteColor(note.id, note.color) : blankColor));
	const editing = $derived(!!note && !!pen);
	const long = $derived(!stuck && isLong(body));

	function edit(e?: MouseEvent) {
		if (!note || pen || sticky.dragging) return;
		caret = e && { x: e.clientX, y: e.clientY };
		text = body;
		pen = new Writing(note.id, body, color);
	}

	function type() {
		if (!note && !pen) {
			if (!text.trim()) return;
			pen = new Writing('', '', blankColor);
		}
		pen?.change(text);
	}

	/** Pen down. The blank sheet is free for the next note at once. */
	async function done() {
		const w = pen;
		if (!w) return;
		if (note) {
			const id = note.id;
			pen = null;
			if (!text.trim()) {
				// rubbed out completely: that's throwing it away
				written.delete(id);
				deleteWithUndo(id, 'Empty note thrown away');
				return;
			}
			if (!(await w.finish()) && !pen) pen = w; // not saved: stay open, with the text in it
		} else {
			const kept = text;
			pen = null;
			text = '';
			if (!kept.trim()) return;
			blankColor = nextColor(blankColor); // the next sheet is another colour
			if (await w.finish()) {
				if (kept.length > 20_000) toast.info('That’s a long one: it’s under Reading, up here.');
			} else if (!text) {
				pen = w;
				text = kept;
			}
		}
	}
	// taken off the screen while writing (another page, the board put away): keep it
	$effect(() => () => {
		const w = untrack(() => pen);
		if (w) void w.finish();
	});

	/** A change made without writing: another colour, a ticked line. */
	async function change(newText: string, newColor: StickyColor) {
		if (!note) {
			blankColor = newColor;
			pen?.change(text, newColor);
		} else if (pen) pen.change(text, newColor);
		else {
			const w = new Writing(note.id, body, color);
			w.change(newText, newColor);
			await w.finish();
		}
	}

	async function run(...args: Parameters<typeof postItem>) {
		busy = true;
		await pen?.flush();
		await postItem(...args);
		busy = false;
	}

	// a stuck note that is too long for its size fades out instead of showing a scrollbar
	let scroller = $state<HTMLElement>();
	let more = $state(false);
	function measure() {
		if (scroller)
			more = scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 6 && !editing;
	}
	$effect(() => {
		void body;
		void editing;
		if (!scroller || !stuck) return;
		measure();
		const seen = new ResizeObserver(measure);
		seen.observe(scroller);
		return () => seen.disconnect();
	});

	function hold(e: PointerEvent) {
		if (!note || !card) return;
		if (stuck) toFront(note.id);
		const on = e.target as Element;
		if (on.closest('button, a, input, [role=menu]')) return;
		// a finger scrolls the board; it drags only by the top of a stuck note
		const top = !!on.closest('[data-top]');
		if (e.pointerType === 'touch' && !(stuck && top)) return;
		// while writing, the mouse selects text; the top still drags
		if (editing && !top) return;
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
		// switching to another window isn't putting the pen down
		if (!pen || !document.hasFocus() || card?.contains(e.relatedTarget as Node | null)) return;
		const w = pen;
		const leave = () =>
			setTimeout(() => {
				if (pen === w && !card?.contains(document.activeElement)) void done();
			});
		// mid-click: what is being clicked must not move away before the click lands
		if (pressed.down) window.addEventListener('pointerup', leave, { once: true });
		else leave();
	}
	const name = (c: string) => `${c[0].toUpperCase()}${c.slice(1)} paper`;
</script>

<article
	bind:this={card}
	{@attach stuck ? ownEscape : null}
	class={cn(
		'paper sheet group/note relative flex flex-col',
		note && !editing && 'cursor-grab select-none',
		note && sticky.dragging === note.id && 'scale-103 cursor-grabbing',
		// see-through over a place that takes it, so you can see where it goes
		note && sticky.dragging === note.id && (drop.over || drop.board) && 'opacity-60',
		busy && 'opacity-60',
		className
	)}
	data-paper={color}
	data-lifted={stuck || editing || undefined}
	data-sticky-note={stuck || undefined}
	{style}
	onpointerdown={note ? hold : undefined}
	onfocusout={away}
>
	{#if note}
		{@const n = note}
		<div
			class={cn('flex h-8 shrink-0 items-center gap-1 pr-1 pl-4', stuck && 'touch-none')}
			data-top
		>
			{#if rolled}
				<span class="min-w-0 flex-1 truncate text-sm font-medium">
					{body.split('\n')[0].replace(/^(#+|\[.?\]|[-*])\s*/, '')}
				</span>
			{:else}
				<time
					class="text-xs text-muted-foreground"
					datetime={n.createdAt.toISOString()}
					title={n.createdAt.toLocaleString()}
				>
					{timeAgo(n.createdAt)}
				</time>
				<span class="ml-auto text-xs text-muted-foreground" role="status">
					{#if pen?.state === 'saved'}Saved{:else if pen?.state === 'failed'}Not saved{/if}
				</span>
			{/if}
			<div
				class={cn(
					'flex transition-opacity',
					!stuck &&
						!editing &&
						'opacity-0 group-focus-within/note:opacity-100 group-hover/note:opacity-100 has-data-[state=open]:opacity-100 pointer-coarse:opacity-100'
				)}
			>
				{#if stuck}
					<Button
						variant="ghost"
						size="icon-xs"
						class="text-muted-foreground"
						aria-label={rolled ? 'Unroll' : 'Roll up'}
						title={rolled ? 'Show the whole note' : 'Show only the first line'}
						onclick={() => roll(n.id)}
					>
						{#if rolled}<ChevronDown />{:else}<ChevronUp />{/if}
					</Button>
				{/if}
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
					<DropdownMenu.Content align="end" class="z-[70] w-52">
						<div class="flex justify-between px-1 py-0.5">
							{#each STICKY_COLORS as c (c)}
								<DropdownMenu.Item
									class="p-1.5"
									aria-label={name(c)}
									onSelect={() => change(body, c)}
								>
									<span
										class={cn(
											'paper paper-chip block size-5 rounded-full',
											c === color && 'ring-2 ring-primary ring-offset-2 ring-offset-popover'
										)}
										data-paper={c}
									></span>
								</DropdownMenu.Item>
							{/each}
						</div>
						<DropdownMenu.Separator />
						<DropdownMenu.Item onSelect={() => stepForNote(n.id, noteLabel(body))}>
							<Paperclip /> Attach to a step…
						</DropdownMenu.Item>
						{#if projects.length}
							<DropdownMenu.Sub>
								<DropdownMenu.SubTrigger><FolderInput /> Add to project</DropdownMenu.SubTrigger>
								<DropdownMenu.SubContent class="z-[70] max-h-72 w-56 overflow-y-auto">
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
				<Button
					variant="ghost"
					size="icon-xs"
					class="text-muted-foreground max-md:hidden"
					aria-label={stuck ? 'Put back' : 'Keep on screen'}
					title={stuck ? 'Back to the board' : 'Keep on screen (or drag it there)'}
					onclick={() => (stuck ? unstick(n.id) : stick(n.id))}
				>
					{#if stuck}<X />{:else}<Pin />{/if}
				</Button>
			</div>
		</div>
		{#if !rolled}
			<!-- the keyboard way in is the Edit button below -->
			<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
			<div
				bind:this={scroller}
				class={cn(
					'note-text min-h-14 flex-1 px-4 pb-4',
					stuck && 'min-h-0 overflow-y-auto',
					stuck && !style?.includes('height') && 'max-h-[60vh]'
				)}
				data-reading
				data-more={(stuck && more) || undefined}
				onscroll={stuck ? measure : undefined}
				onclick={edit}
			>
				{#if editing}
					<RichText
						bind:value={text}
						label="Edit sticky note"
						autofocus
						{caret}
						oninput={type}
						enterSaves={false}
						onsubmit={done}
						oncancel={done}
					/>
				{:else if long}
					<!-- on the board only how it begins: the rest is for the reader -->
					<div class="max-h-72 overflow-hidden mask-b-from-60%">
						<!-- a tick here would save only this part -->
						<NoteBody text={beginning(body)} ontick={() => {}} />
					</div>
					<Button
						variant="outline"
						size="sm"
						class="mt-2"
						onclick={(e: MouseEvent) => {
							e.stopPropagation();
							read({
								kind: 'text',
								title: noteLabel(body),
								text: splitNote(body).text,
								doc: note ? `note:${note.id}` : undefined
							});
						}}
					>
						<BookOpen /> Read all of it
						<span class="font-normal text-muted-foreground">
							{minutesToRead(body, note ? `note:${note.id}` : undefined)} min
						</span>
					</Button>
				{:else}
					<NoteBody text={body} ontick={(t: string) => change(t, color)} />
					<button
						type="button"
						class="sr-only"
						onclick={(e) => {
							e.stopPropagation();
							edit();
						}}
					>
						Edit
					</button>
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
		{/if}
	{:else}
		<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
		<div
			class="note-text min-h-24 cursor-text px-4 pt-4"
			onclick={(e) => {
				// anywhere on the sheet, not only on its first line
				if (e.target === e.currentTarget)
					card?.querySelector<HTMLElement>('[role=textbox]')?.focus();
			}}
		>
			<RichText
				bind:value={text}
				label="New sticky note"
				placeholder="Write a note…"
				{autofocus}
				class="max-h-[45vh] overflow-y-auto"
				oninput={type}
				enterSaves={false}
				onsubmit={done}
				oncancel={() => (text.trim() ? done() : oncancel?.())}
			/>
		</div>
		<div class="flex h-11 items-center gap-1 px-2.5">
			{#each STICKY_COLORS as c (c)}
				<button
					type="button"
					class="grid size-7 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary"
					aria-label={name(c)}
					title={name(c)}
					aria-pressed={c === color}
					onmousedown={(e) => e.preventDefault()}
					onclick={() => change(text, c)}
				>
					<span
						class={cn(
							'paper paper-chip size-4 rounded-full transition-transform',
							c === color && 'ring-2 ring-primary ring-offset-2 ring-offset-card'
						)}
						data-paper={c}
					></span>
				</button>
			{/each}
			<span class="ml-auto text-xs text-muted-foreground" role="status">
				{#if pen?.state === 'saved'}Saved{:else if pen?.state === 'failed'}Not saved{/if}
			</span>
			{#if text.trim()}
				<Button
					variant="ghost"
					size="sm"
					title="Put it on the board and take a new sheet (⌘↵)"
					onmousedown={(e: MouseEvent) => e.preventDefault()}
					onclick={done}
				>
					Done
				</Button>
			{/if}
		</div>
	{/if}
</article>
