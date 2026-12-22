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
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import List from '#lib/components/app/List.svelte';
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
	class={cn('gap-2', className)}
	onclick={() => (open = true)}
	aria-label="Sticky notes"
	title="Sticky notes (⌘K)"
>
	<StickyNote class="size-4 text-amber-500" />
	<span class="hidden sm:inline">Notes</span>
	{#if notes.length}
		<span
			class="min-w-5 rounded-full bg-muted px-1.5 text-center text-xs font-medium text-muted-foreground tabular-nums"
		>
			{notes.length}
		</span>
	{/if}
</Button>

<Dialog.Root bind:open>
	<!-- a panel pinned to the top right -->
	<Dialog.Content
		class="top-3 right-3 left-auto flex max-h-[calc(100vh-1.5rem)] w-[calc(100vw-1.5rem)] max-w-md translate-x-0 translate-y-0 flex-col gap-4 overflow-hidden p-5 sm:top-4 sm:right-4"
	>
		<Dialog.Header class="pr-6">
			<Dialog.Title class="flex items-center gap-2">
				<StickyNote class="size-4 text-amber-500" /> Sticky notes
			</Dialog.Title>
			<Dialog.Description>Quick notes that aren't in a project yet.</Dialog.Description>
		</Dialog.Header>

		<CaptureBar {projects} {today} placeholder="Write a note…" autofocus compact />

		<div class="-mx-5 min-h-0 flex-1 overflow-y-auto px-5 pb-1">
			{#if notes.length}
				<List label="Sticky notes">
					{#each notes as note (note.id)}
						<li
							class={cn(
								'group/note flex items-start gap-3 px-4 py-3 text-sm transition hover:bg-muted/30',
								busy === note.id && 'pointer-events-none opacity-50'
							)}
						>
							<span class="grid h-6 w-2 shrink-0 place-items-center" aria-hidden="true">
								<span class="size-1.5 rounded-full bg-amber-500"></span>
							</span>
							<div class="min-w-0 flex-1">
								<p class="line-clamp-4 text-[15px] leading-6 break-words whitespace-pre-wrap">
									<Linkify text={note.body} />
								</p>
								<div class="-mb-1 flex h-7 items-center gap-1">
									<time
										class="text-xs text-muted-foreground"
										datetime={note.createdAt.toISOString()}
										title={note.createdAt.toLocaleString()}
									>
										{timeAgo(note.createdAt)}
									</time>
									<div
										class="ml-auto flex items-center opacity-0 transition group-hover/note:opacity-100 focus-within:opacity-100 pointer-coarse:opacity-100"
									>
										{#if projects.length}
											<DropdownMenu.Root>
												<DropdownMenu.Trigger>
													{#snippet child({ props })}
														<Button
															{...props}
															variant="ghost"
															size="icon-sm"
															class="text-muted-foreground"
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
											size="icon-sm"
											class="text-muted-foreground"
											aria-label="Turn into a to-do"
											title="Turn into a to-do"
											onclick={() =>
												run(note.id, 'convert', { id: note.id, type: 'TODO' }, 'Now a to-do')}
										>
											<Circle />
										</Button>
										<Button
											variant="ghost"
											size="icon-sm"
											class="text-muted-foreground hover:text-destructive"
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
								</div>
							</div>
						</li>
					{/each}
				</List>
			{:else}
				<EmptyState icon={StickyNote} title="No sticky notes" description="Write one above." />
			{/if}
		</div>

		<p class="hidden items-center gap-1 text-xs text-muted-foreground sm:flex">
			<Kbd>⌘</Kbd><Kbd>K</Kbd> opens this from anywhere
		</p>
	</Dialog.Content>
</Dialog.Root>
