<script lang="ts">
	// The notes attached to a stop or a step: a click opens one in the reader.
	import { minutesFor } from '#lib/docs.js';
	import { wpmFor } from '#lib/components/reader/pace.svelte.js';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import X from '@lucide/svelte/icons/x';
	import { isHidden } from '#lib/components/items/undo.svelte.js';
	import { postItem } from '#lib/components/items/post.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { StepReading } from '#lib/server/repositories/reading.js';
	import { cn } from '#lib/utils.js';
	import { openNote } from './reading.svelte.js';

	type Props = { notes: StepReading[]; name: string; class?: string };
	let { notes, name, class: className }: Props = $props();
	const shown = $derived(notes.filter((n) => !isHidden(n.id)));
</script>

{#if shown.length}
	<ul class={cn('grid gap-1.5', className)} aria-label="To read for {name}">
		{#each shown as n (n.id)}
			<li
				class="group/note flex items-center rounded-lg border bg-background/40 pr-1 transition-colors hover:border-primary/40"
			>
				<button
					type="button"
					class="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg py-1.5 pl-3 text-left text-sm leading-6 outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50"
					onclick={() => openNote(n.id)}
				>
					<BookOpen class="size-4 shrink-0 text-primary" aria-hidden="true" />
					<span class="min-w-0 flex-1 truncate font-medium">{n.title}</span>
					<span class="shrink-0 pr-1 text-xs text-muted-foreground tabular-nums">
						{minutesFor(n.words, wpmFor(`note:${n.id}`))} min
					</span>
				</button>
				<Button
					variant="ghost"
					size="icon-xs"
					class="text-muted-foreground opacity-0 group-hover/note:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100"
					aria-label="Take {n.title} off this step"
					title="Take it off. The note stays."
					onclick={() =>
						postItem('attach', { id: n.id, node: n.nodeId, on: '0' }, 'Taken off. The note stays.')}
				>
					<X />
				</Button>
			</li>
		{/each}
	</ul>
{/if}
