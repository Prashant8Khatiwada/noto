<script lang="ts">
	// A reference note, as a page: read it, change it, or write a new one. The same
	// note could be typed in the writing box as "# Title +tag"; this is the form for it.
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import ArrowUpRight from '@lucide/svelte/icons/arrow-up-right';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Paperclip from '@lucide/svelte/icons/paperclip';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import X from '@lucide/svelte/icons/x';
	import Picker from '#lib/components/app/Picker.svelte';
	import RichText from '#lib/components/editor/RichText.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { isLong } from '#lib/docs.js';
	import { read } from '#lib/components/reader/reader.svelte.js';
	import { stepForNote } from '#lib/components/reading/reading.svelte.js';
	import { linkRuns, noteLabel, splitNote } from '#lib/reference.js';
	import { timeAgo } from '#lib/utils/time.js';
	import Markdown from './Markdown.svelte';
	import { postItem } from './post.js';
	import { deleteWithUndo } from './undo.svelte.js';

	type Note = { id: string; body: string; createdAt?: Date };
	type Props = {
		open?: boolean;
		/** the note to show; null = a new one */
		note?: Note | null;
		/** start in the form instead of reading (existing notes) */
		edit?: boolean;
		/** a new note goes into this project */
		threadId?: string | null;
		/** a new note is for this line of a road */
		node?: string;
		/** a new note starts with this tag */
		tag?: string;
		/** a new note starts with this title and text */
		start?: { title: string; text: string };
		/** let the user pick the project (outside a project page) */
		chooseProject?: boolean;
		/** tags already in use, offered as one-click choices */
		tags?: string[];
		/** the notes around this one, for previous / next; onshow moves to one */
		among?: Note[];
		onshow?: (note: Note) => void;
	};
	let {
		open = $bindable(false),
		note = null,
		edit = false,
		threadId = null,
		node,
		tag = '',
		start,
		chooseProject = false,
		tags = [],
		among = [],
		onshow
	}: Props = $props();

	const projects = $derived((page.data.projects ?? []) as { id: string; title: string }[]);
	const parts = $derived(splitNote(note?.body ?? ''));
	const at = $derived(among.findIndex((n) => n.id === note?.id));

	let editing = $state(false);
	let title = $state('');
	let tagList = $state<string[]>([]);
	let tagDraft = $state('');
	let text = $state('');
	let picked = $state('');
	let pending = $state(false);

	// a fresh form each time it opens
	$effect(() => {
		if (!open) return;
		untrack(() => {
			fill();
			editing = edit || !note;
			picked = threadId ?? '';
		});
	});
	function fill() {
		title = note ? parts.title : (start?.title ?? '');
		tagList = note ? parts.tags : tag ? [tag] : [];
		tagDraft = '';
		text = note ? parts.text : (start?.text ?? '');
	}

	const offered = $derived(tags.filter((t) => !tagList.includes(t)).slice(0, 8));
	function addTag(raw: string) {
		const words = raw
			.toLowerCase()
			.split(/[\s,]+/)
			.map((w) => w.replace(/^[+#]/, ''))
			.filter(Boolean);
		tagList = [...new Set([...tagList, ...words])];
		tagDraft = '';
	}
	function tagKey(e: KeyboardEvent) {
		if (['Enter', ',', ' '].includes(e.key) && !e.isComposing) {
			if (tagDraft.trim() || e.key !== 'Enter') e.preventDefault();
			if (tagDraft.trim()) addTag(tagDraft);
		} else if (e.key === 'Backspace' && !tagDraft) tagList = tagList.slice(0, -1);
	}

	async function save(e: SubmitEvent) {
		e.preventDefault();
		pending = true;
		const fields = {
			id: note?.id ?? '',
			threadId: picked,
			title,
			tags: [...tagList, tagDraft].join(' '),
			node: note ? '' : (node ?? ''),
			text
		};
		const ok = await postItem(
			'saveNote',
			fields,
			note ? 'Note saved' : node ? 'Attached to the step' : 'Note added'
		);
		pending = false;
		if (ok) open = false;
	}

	// back to reading; a new note, or one opened to edit, just closes
	function cancel() {
		if (note && !edit) editing = false;
		else open = false;
	}

	function remove() {
		if (!note) return;
		open = false;
		deleteWithUndo(note.id, 'Note deleted');
	}

	function move(step: number) {
		const next = among[at + step];
		if (next) onshow?.(next);
	}
	function onkeydown(e: KeyboardEvent) {
		if (editing || at < 0) return;
		if (e.key === 'ArrowLeft') move(-1);
		else if (e.key === 'ArrowRight') move(1);
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content size="lg" class="gap-0 sm:min-h-[26rem]" {onkeydown}>
		{#if editing}
			<Dialog.Title class="mb-4 text-xs font-medium text-muted-foreground">
				{note ? 'Edit note' : node ? 'New note for this step' : 'New note'}
			</Dialog.Title>
			<form id="note-form" class="flex flex-1 flex-col" onsubmit={save}>
				<input
					bind:value={title}
					maxlength={200}
					aria-label="Title"
					placeholder="Title"
					autocomplete="off"
					class="w-full bg-transparent pr-10 text-xl font-semibold tracking-tight outline-none placeholder:text-muted-foreground/60"
				/>
				<div class="mt-3 flex min-h-7 flex-wrap items-center gap-1.5 text-sm">
					{#each tagList as t (t)}
						<span
							class="inline-flex h-7 items-center gap-0.5 rounded-md bg-primary/10 pr-1 pl-2 font-medium text-primary"
						>
							+{t}
							<button
								type="button"
								class="rounded p-0.5 hover:bg-primary/15"
								aria-label="Remove tag {t}"
								onclick={() => (tagList = tagList.filter((x) => x !== t))}
							>
								<X class="size-3.5" />
							</button>
						</span>
					{/each}
					<input
						bind:value={tagDraft}
						aria-label="Tags"
						placeholder={tagList.length ? 'Add another' : 'Add a tag, e.g. resources'}
						autocomplete="off"
						onkeydown={tagKey}
						onblur={() => tagDraft.trim() && addTag(tagDraft)}
						class="h-7 w-48 min-w-0 bg-transparent outline-none placeholder:text-muted-foreground"
					/>
				</div>
				{#if offered.length}
					<div class="mt-1 -ml-2 flex flex-wrap">
						{#each offered as t (t)}
							<Button
								variant="ghost"
								size="xs"
								class="text-muted-foreground"
								aria-label="Add tag {t}"
								onclick={() => addTag(t)}
							>
								+{t}
							</Button>
						{/each}
					</div>
				{/if}
				<div class="mt-4 flex-1 border-t pt-4">
					<RichText
						bind:value={text}
						label="Text"
						placeholder="Paste links or write. / for lists and headings"
						class="max-h-[50vh] min-h-48 overflow-y-auto text-[15px]"
						oncancel={cancel}
					/>
				</div>
				{#if chooseProject && !note && projects.length}
					<div class="mt-4 flex items-center gap-3 text-sm">
						<span class="font-medium">Project</span>
						<Picker
							bind:value={picked}
							label="Project"
							class="w-full sm:w-72"
							options={[
								{ value: '', label: 'No project' },
								...projects.map((p) => ({ value: p.id, label: p.title }))
							]}
						/>
					</div>
				{/if}
			</form>
		{:else if note}
			<Dialog.Header>
				<Dialog.Title class="text-xl leading-7 tracking-tight">{noteLabel(note.body)}</Dialog.Title>
				<p class="flex flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
					{#each parts.tags as t (t)}<span class="font-medium text-primary">+{t}</span>{/each}
					{#if note.createdAt}
						{#if parts.tags.length}<span aria-hidden="true">·</span>{/if}
						<time datetime={note.createdAt.toISOString()} title={note.createdAt.toLocaleString()}>
							{timeAgo(note.createdAt)}
						</time>
					{/if}
				</p>
			</Dialog.Header>
			<div class="mt-5 max-h-[60vh] min-h-0 flex-1 overflow-y-auto" data-reading>
				{#each linkRuns(parts.text) as run, i (i)}
					{#if 'links' in run}
						<!-- a list of nothing but links: one row each, with where it goes -->
						<ul class="my-1 grid grid-cols-[minmax(0,1fr)]">
							{#each run.links as l, j (j)}
								<li class="group/row">
									<!-- eslint-disable svelte/no-navigation-without-resolve -- other sites -->
									<a
										href={l.href}
										target="_blank"
										rel="noopener noreferrer nofollow"
										class="group/link flex items-center gap-3 border-b py-2.5 group-last/row:border-b-0 hover:text-primary"
									>
										<span class="min-w-0 truncate text-[15px] font-medium">{l.label}</span>
										<span class="ml-auto shrink-0 text-xs text-muted-foreground">{l.host}</span>
										<ArrowUpRight
											class="size-4 shrink-0 text-muted-foreground group-hover/link:text-primary"
										/>
									</a>
									<!-- eslint-enable svelte/no-navigation-without-resolve -->
								</li>
							{/each}
						</ul>
					{:else}
						<Markdown text={run.text.trim()} class="text-[15px] leading-7" />
					{/if}
				{:else}
					<p class="text-sm text-muted-foreground">Only a title so far.</p>
				{/each}
			</div>
		{/if}

		<Dialog.Footer class="mt-6 flex-row items-center justify-end">
			{#if editing}
				{#if note}
					<Button
						variant="ghost"
						class="mr-auto text-destructive hover:text-destructive"
						onclick={remove}
					>
						<Trash2 /> Delete
					</Button>
				{:else if threadId && !node}
					<p class="mr-auto hidden text-xs text-muted-foreground sm:block">
						Same as typing <span class="font-mono text-foreground/80"># Title +tag</span> in the writing
						box
					</p>
				{/if}
				<Button variant="outline" onclick={cancel}>Cancel</Button>
				<Button type="submit" form="note-form" disabled={pending || !(title.trim() || text.trim())}>
					Save note
				</Button>
			{:else}
				{#if at >= 0 && among.length > 1}
					<div class="mr-auto flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
						<Button
							variant="ghost"
							size="icon-sm"
							aria-label="Previous note"
							disabled={at === 0}
							onclick={() => move(-1)}
						>
							<ChevronLeft />
						</Button>
						{at + 1} of {among.length}
						<Button
							variant="ghost"
							size="icon-sm"
							aria-label="Next note"
							disabled={at === among.length - 1}
							onclick={() => move(1)}
						>
							<ChevronRight />
						</Button>
					</div>
				{/if}
				{#if isLong(parts.text)}
					<Button
						variant="outline"
						onclick={() =>
							note &&
							read({
								kind: 'text',
								title: noteLabel(note.body),
								text: parts.text,
								doc: `note:${note.id}`
							})}
					>
						<BookOpen /> Full page
					</Button>
				{/if}
				<Button
					variant="outline"
					onclick={() => {
						if (!note) return;
						open = false;
						stepForNote(note.id, noteLabel(note.body));
					}}
				>
					<Paperclip /> Attach to a step
				</Button>
				<Button
					variant="outline"
					onclick={() => {
						fill();
						editing = true;
					}}
				>
					<Pencil /> Edit
				</Button>
			{/if}
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
