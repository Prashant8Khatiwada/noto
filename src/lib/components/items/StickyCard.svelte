<script lang="ts">
	// One sticky note: click the paper to write on it. Saved when you press Enter
	// or click away. Without a note it's a blank one, for writing the next.
	import Circle from '@lucide/svelte/icons/circle';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import FolderInput from '@lucide/svelte/icons/folder-input';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Pin from '@lucide/svelte/icons/pin';
	import PinOff from '@lucide/svelte/icons/pin-off';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import RichText from '#lib/components/editor/RichText.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { STICKY_COLORS, stickyColor, type StickyColor } from '#lib/sticky.js';
	import { cn } from '#lib/utils.js';
	import { timeAgo } from '#lib/utils/time.js';
	import Markdown from './Markdown.svelte';
	import { postItem } from './post.js';
	import { startDrag, stick, sticky, unstick } from './sticky.svelte.js';
	import { deleteWithUndo } from './undo.svelte.js';

	type Note = { id: string; body: string; color: string | null; createdAt: Date };
	type Props = {
		note?: Note | null;
		projects?: { id: string; title: string }[];
		/** on the page, off the strip */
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
	const color = $derived(note ? stickyColor(note.color) : blankColor);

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
		if (!note) text = '';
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

	function away(e: FocusEvent) {
		if (!card?.contains(e.relatedTarget as Node | null) && document.hasFocus()) void save();
	}
</script>

{#snippet swatch(c: StickyColor)}
	<span
		class={cn(
			'paper block size-5 rounded-full ring-1 ring-black/15 dark:ring-white/25',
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
		class="max-h-80 min-h-14 overflow-y-auto text-sm"
		onsubmit={save}
		oncancel={() => {
			if (note) editing = false;
			else oncancel?.();
		}}
	/>
{/snippet}

<article
	bind:this={card}
	class={cn(
		'paper group/note relative flex flex-col rounded-md text-sm shadow-sm ring-1 ring-black/5',
		stuck && 'shadow-xl',
		note && sticky.dragging === note.id && 'cursor-grabbing shadow-2xl',
		busy && 'opacity-60',
		className
	)}
	data-paper={color}
	{style}
	onfocusout={note && !editing ? undefined : away}
>
	{#if note}
		{@const n = note}
		<!-- the top edge: drag it, or use the pin -->
		<!-- the pin does the same from the keyboard -->
		<!-- svelte-ignore a11y_no_static_element_interactions -->
		<div
			class="flex h-8 touch-none items-center gap-1 pr-1 pl-3 md:cursor-grab"
			onpointerdown={(e) => {
				if (card && !(e.target as Element).closest('button')) startDrag(e, n.id, card);
			}}
		>
			<time
				class="text-xs text-muted-foreground select-none"
				datetime={n.createdAt.toISOString()}
				title={n.createdAt.toLocaleString()}
			>
				{timeAgo(n.createdAt)}
			</time>
			<div
				class="ml-auto flex opacity-0 transition-opacity group-hover/note:opacity-100 focus-within:opacity-100 has-data-[state=open]:opacity-100 pointer-coarse:opacity-100"
			>
				<Button
					variant="ghost"
					size="icon-xs"
					class="text-muted-foreground max-md:hidden"
					aria-label={stuck ? 'Put back' : 'Keep on screen'}
					title={stuck ? 'Put back with the others' : 'Keep on screen (or drag it there)'}
					onclick={() => (stuck ? unstick(n.id) : stick(n.id))}
				>
					{#if stuck}<PinOff />{:else}<Pin />{/if}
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
		<div class="px-3 pb-3">
			{#if editing}
				{@render writing()}
			{:else}
				<!-- "Edit" in the menu does the same from the keyboard -->
				<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
				<div class="max-h-80 min-h-10 cursor-text overflow-y-auto" onclick={edit}>
					<Markdown text={n.body} class="text-sm leading-6" />
				</div>
			{/if}
		</div>
	{:else}
		<div class="px-3 pt-3">{@render writing()}</div>
		<div class="flex items-center gap-1 px-2 pb-2">
			{#each STICKY_COLORS as c (c)}
				<button
					type="button"
					class="rounded-full p-0.5"
					aria-label="{c[0].toUpperCase()}{c.slice(1)} paper"
					aria-pressed={c === color}
					onclick={() => paint(c)}
				>
					<span class="block scale-75">{@render swatch(c)}</span>
				</button>
			{/each}
			{#if text.trim()}<span class="ml-auto pr-1 text-xs text-muted-foreground">↵ keep</span>{/if}
		</div>
	{/if}
</article>
