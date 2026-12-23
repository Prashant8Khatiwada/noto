<script lang="ts">
	// A reference note: read it, change it, or write a new one. The same note could
	// be typed in the writing box as "# Title +tag"; this is the form for it.
	import { untrack } from 'svelte';
	import { page } from '$app/state';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Field from '#lib/components/app/Field.svelte';
	import Picker from '#lib/components/app/Picker.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { noteLabel, splitNote } from '#lib/reference.js';
	import Markdown from './Markdown.svelte';
	import TextEditor from './TextEditor.svelte';
	import { postItem } from './post.js';
	import { deleteWithUndo } from './undo.svelte.js';

	type Props = {
		open?: boolean;
		/** the note to show; null = a new one */
		note?: { id: string; body: string } | null;
		/** start in the form instead of reading (existing notes) */
		edit?: boolean;
		/** a new note goes into this project */
		threadId?: string | null;
		/** a new note starts with this tag */
		tag?: string;
		/** let the user pick the project (outside a project page) */
		chooseProject?: boolean;
		/** tags already in use, offered as one-click choices */
		tags?: string[];
	};
	let {
		open = $bindable(false),
		note = null,
		edit = false,
		threadId = null,
		tag = '',
		chooseProject = false,
		tags = []
	}: Props = $props();

	const projects = $derived((page.data.projects ?? []) as { id: string; title: string }[]);
	let editing = $state(false);
	let title = $state('');
	let tagText = $state('');
	let text = $state('');
	let picked = $state('');
	let pending = $state(false);

	// a fresh form each time it opens
	$effect(() => {
		if (!open) return;
		untrack(() => {
			editing = edit || !note;
			const parts = splitNote(note?.body ?? '');
			title = parts.title;
			tagText = note ? parts.tags.join(' ') : tag;
			text = parts.text;
			picked = threadId ?? '';
		});
	});

	const words = $derived(tagText.toLowerCase().split(/[\s,]+/));
	const offered = $derived(tags.filter((t) => !words.includes(t)).slice(0, 8));

	async function save(e: SubmitEvent) {
		e.preventDefault();
		pending = true;
		const fields = { id: note?.id ?? '', threadId: picked, title, tags: tagText, text };
		const ok = await postItem('saveNote', fields, note ? 'Note saved' : 'Note added');
		pending = false;
		if (ok) open = false;
	}

	function remove() {
		if (!note) return;
		open = false;
		deleteWithUndo(note.id, 'Note deleted');
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content size="lg">
		<Dialog.Header>
			<Dialog.Title>
				{note ? (editing ? 'Edit note' : noteLabel(note.body)) : 'New reference note'}
			</Dialog.Title>
			{#if !note}
				<Dialog.Description>
					Something to look up again: links, a method, a checklist, facts.
				</Dialog.Description>
			{/if}
		</Dialog.Header>

		{#if editing}
			<form id="note-form" class="grid gap-4" onsubmit={save}>
				<Field label="Title">
					<Input
						bind:value={title}
						maxlength={200}
						placeholder="e.g. Courses worth taking"
						autocomplete="off"
					/>
				</Field>
				<div class="grid gap-1.5">
					<Field label="Tags" hint="optional">
						<Input bind:value={tagText} placeholder="e.g. resources" autocomplete="off" />
					</Field>
					{#if offered.length}
						<div class="flex flex-wrap gap-1">
							{#each offered as t (t)}
								<Button
									variant="ghost"
									size="xs"
									class="text-muted-foreground"
									aria-label="Add tag {t}"
									onclick={() => (tagText = `${tagText.trim()} ${t}`.trim())}
								>
									+{t}
								</Button>
							{/each}
						</div>
					{/if}
				</div>
				<div class="grid gap-1.5">
					<span class="text-sm font-medium">Text</span>
					<TextEditor
						bind:value={text}
						label="Text"
						rows={3}
						placeholder="Paste links or write. / for lists and headings"
					/>
				</div>
				{#if chooseProject && !note && projects.length}
					<div class="grid gap-1.5">
						<span class="text-sm font-medium">Project</span>
						<Picker
							bind:value={picked}
							label="Project"
							options={[
								{ value: '', label: 'No project' },
								...projects.map((p) => ({ value: p.id, label: p.title }))
							]}
						/>
					</div>
				{/if}
			</form>
		{:else if note}
			{@const parts = splitNote(note.body)}
			<div class="max-h-[60vh] overflow-y-auto">
				{#if parts.text}
					<Markdown text={parts.text} class="text-[15px] leading-6" />
				{:else}
					<p class="text-sm text-muted-foreground">Only a title so far.</p>
				{/if}
			</div>
		{/if}

		<Dialog.Footer>
			{#if note && editing}
				<Button
					variant="ghost"
					class="mr-auto text-destructive hover:text-destructive"
					onclick={remove}
				>
					<Trash2 /> Delete
				</Button>
			{/if}
			{#if editing}
				<Button variant="outline" onclick={() => (open = false)}>Cancel</Button>
				<Button type="submit" form="note-form" disabled={pending || !(title.trim() || text.trim())}>
					Save note
				</Button>
			{:else}
				<Button variant="outline" onclick={() => (editing = true)}><Pencil /> Edit</Button>
			{/if}
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
