<script lang="ts">
	// A project's reference notes, grouped by tag. Groups open on click, so the
	// list stays short however many notes there are.
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Plus from '@lucide/svelte/icons/plus';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import List from '#lib/components/app/List.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { groupReference, noteLabel } from '#lib/reference.js';
	import { cn } from '#lib/utils.js';
	import NoteDialog from './NoteDialog.svelte';
	import { isHidden } from './undo.svelte.js';

	type Note = { id: string; body: string };
	let { notes, threadId }: { notes: Note[]; threadId: string } = $props();

	const groups = $derived(groupReference(notes.filter((n) => !isHidden(n.id))));
	const count = $derived(new Set(groups.flatMap((g) => g.notes.map((n) => n.id))).size);
	let expanded = $state<string[]>([]);
	const isOpen = (tag: string) => groups.length === 1 || expanded.includes(tag);
	const toggle = (tag: string) =>
		(expanded = expanded.includes(tag) ? expanded.filter((t) => t !== tag) : [...expanded, tag]);

	let dialog = $state(false);
	let shown = $state<Note | null>(null);
	function show(note: Note | null) {
		shown = note;
		dialog = true;
	}
</script>

<Section title="Reference" {count} class="content-start">
	{#snippet action()}
		<Button variant="ghost" size="sm" class="text-muted-foreground" onclick={() => show(null)}>
			<Plus /> Add
		</Button>
	{/snippet}
	{#if groups.length}
		<List label="Reference">
			{#each groups as g (g.tag)}
				{@const name = g.tag || 'other'}
				<li class="text-sm">
					<button
						type="button"
						class="flex w-full items-center gap-2 px-4 py-2.5 text-left font-medium hover:bg-muted/30"
						aria-expanded={isOpen(g.tag)}
						onclick={() => toggle(g.tag)}
					>
						<ChevronRight
							class={cn(
								'size-4 shrink-0 text-muted-foreground transition-transform',
								isOpen(g.tag) && 'rotate-90'
							)}
						/>
						<span class="min-w-0 flex-1 truncate first-letter:uppercase">{name}</span>
						<span class="text-xs font-normal text-muted-foreground tabular-nums">
							{g.notes.length}
						</span>
					</button>
					{#if isOpen(g.tag)}
						<ul class="pb-2">
							{#each g.notes as n (n.id)}
								<li>
									<button
										type="button"
										class="block w-full truncate py-1.5 pr-4 pl-10 text-left text-muted-foreground hover:text-foreground hover:underline"
										onclick={() => show(n)}
									>
										{noteLabel(n.body)}
									</button>
								</li>
							{/each}
						</ul>
					{/if}
				</li>
			{/each}
		</List>
	{:else}
		<EmptyState size="sm" title="Links, methods and facts to look up again." />
	{/if}
</Section>

<NoteDialog
	bind:open={dialog}
	note={shown}
	{threadId}
	tags={groups.map((g) => g.tag).filter(Boolean)}
/>
