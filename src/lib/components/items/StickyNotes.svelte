<script lang="ts">
	import StickyNote from '@lucide/svelte/icons/sticky-note';
	import Circle from '@lucide/svelte/icons/circle';
	import FolderInput from '@lucide/svelte/icons/folder-input';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Kbd } from '#lib/components/ui/kbd/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import CaptureBar from './CaptureBar.svelte';
	import Linkify from './Linkify.svelte';
	import { postItem } from './post.js';
	import { cn } from '#lib/utils.js';
	import { timeAgo } from '#lib/utils/time.js';
	import type { Day } from '#lib/utils/day.js';

	type Project = { id: string; title: string; slug: string };
	type Note = { id: string; body: string; createdAt: Date };
	type Props = { notes: Note[]; projects: Project[]; today: Day; class?: string };
	let { notes, projects, today, class: className }: Props = $props();

	let open = $state(false);
	let busy = $state<string | null>(null);

	async function run(id: string, ...args: Parameters<typeof postItem>) {
		busy = id;
		await postItem(...args);
		busy = null;
	}

	// ⌘K / Ctrl+K from anywhere opens (or closes) the notes
	function onkeydown(e: KeyboardEvent) {
		if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
			e.preventDefault();
			open = !open;
		}
	}
</script>

<svelte:window {onkeydown} />

<Button
	variant="outline"
	class={cn(
		'gap-2 border-amber-300/70 bg-amber-50 text-amber-900 shadow-xs hover:bg-amber-100 dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-200 dark:hover:bg-amber-400/20',
		className
	)}
	onclick={() => (open = true)}
	aria-label="Sticky notes"
	title="Sticky notes (⌘K)"
>
	<StickyNote class="size-4" />
	<span class="hidden sm:inline">Notes</span>
	{#if notes.length}
		<span
			class="min-w-5 rounded-full bg-amber-200/80 px-1.5 text-center text-[11px] font-semibold tabular-nums dark:bg-amber-400/25"
		>
			{notes.length}
		</span>
	{/if}
</Button>

<Dialog.Root bind:open>
	<!-- a panel pinned to the top right, like a pad of sticky notes -->
	<Dialog.Content
		class="top-3 right-3 left-auto flex max-h-[calc(100vh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-md translate-x-0 translate-y-0 flex-col gap-4 overflow-hidden p-4 sm:top-4 sm:right-4"
	>
		<Dialog.Header class="pr-6">
			<Dialog.Title class="flex items-center gap-2">
				<StickyNote class="size-4 text-amber-500" /> Sticky notes
			</Dialog.Title>
			<Dialog.Description>
				Jot things down quickly. They wait here until you put them in a project or turn them into a
				to-do.
			</Dialog.Description>
		</Dialog.Header>

		<CaptureBar
			{projects}
			{today}
			placeholder="New sticky note…"
			autofocus
			class="border-amber-300/70 bg-amber-50 dark:border-amber-400/30 dark:bg-amber-400/10"
		/>

		<div class="-mx-4 min-h-0 flex-1 overflow-y-auto px-4 pb-1">
			{#if notes.length}
				<ul class="grid gap-3 sm:grid-cols-2">
					{#each notes as note, i (note.id)}
						<li
							class={cn(
								'group/note flex min-h-28 flex-col rounded-lg border border-amber-200/80 bg-amber-100/70 p-3 text-sm text-amber-950 shadow-sm transition dark:border-amber-400/20 dark:bg-amber-400/10 dark:text-amber-50',
								// a slight tilt, like real notes on a wall
								i % 3 === 0 ? '-rotate-[0.6deg]' : i % 3 === 1 ? 'rotate-[0.5deg]' : '',
								busy === note.id && 'opacity-50'
							)}
						>
							<p class="line-clamp-6 flex-1 leading-relaxed whitespace-pre-wrap">
								<Linkify text={note.body} />
							</p>
							<div class="mt-2 flex items-center gap-0.5">
								<time
									class="mr-auto text-xs text-amber-900/60 dark:text-amber-100/50"
									datetime={note.createdAt.toISOString()}
									title={note.createdAt.toLocaleString()}
								>
									{timeAgo(note.createdAt)}
								</time>
								{#if projects.length}
									<DropdownMenu.Root>
										<DropdownMenu.Trigger>
											{#snippet child({ props })}
												<Button
													{...props}
													variant="ghost"
													size="icon-xs"
													class="text-amber-900/70 hover:bg-amber-200/70 dark:text-amber-100/70 dark:hover:bg-amber-400/20"
													aria-label="Add to project"
													title="Add to project"
												>
													<FolderInput />
												</Button>
											{/snippet}
										</DropdownMenu.Trigger>
										<DropdownMenu.Content align="end" class="max-h-72 w-56 overflow-y-auto">
											<DropdownMenu.Label>Add to project</DropdownMenu.Label>
											{#each projects as p (p.id)}
												<DropdownMenu.Item
													onSelect={() =>
														run(
															note.id,
															'file',
															{ id: note.id, threadId: p.id },
															`Added to ${p.title}`
														)}
												>
													<span class="truncate">{p.title}</span>
												</DropdownMenu.Item>
											{/each}
										</DropdownMenu.Content>
									</DropdownMenu.Root>
								{/if}
								<Button
									variant="ghost"
									size="icon-xs"
									class="text-amber-900/70 hover:bg-amber-200/70 dark:text-amber-100/70 dark:hover:bg-amber-400/20"
									aria-label="Turn into a to-do"
									title="Turn into a to-do"
									onclick={() =>
										run(note.id, 'convert', { id: note.id, type: 'TODO' }, 'Now a to-do')}
								>
									<Circle />
								</Button>
								<Button
									variant="ghost"
									size="icon-xs"
									class="text-amber-900/70 hover:bg-amber-200/70 hover:text-destructive dark:text-amber-100/70 dark:hover:bg-amber-400/20"
									aria-label="Delete note"
									title="Delete"
									onclick={() => {
										if (confirm('Delete this note?'))
											void run(note.id, 'delete', { id: note.id }, 'Deleted');
									}}
								>
									<Trash2 />
								</Button>
							</div>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="rounded-lg border border-dashed p-6 text-center text-sm text-muted-foreground">
					No sticky notes. Write one above.
				</p>
			{/if}
		</div>

		<p class="hidden items-center gap-1 text-xs text-muted-foreground sm:flex">
			<Kbd>⌘</Kbd><Kbd>K</Kbd> opens this from anywhere
		</p>
	</Dialog.Content>
</Dialog.Root>
