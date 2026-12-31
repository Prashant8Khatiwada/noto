<script lang="ts">
	// Everything marked in this text, in its order: a click goes there.
	import Bookmark from '@lucide/svelte/icons/bookmark';
	import X from '@lucide/svelte/icons/x';
	import { Button } from '#lib/components/ui/button/index.js';
	import { marks, removeMark } from './marks.svelte.js';

	let { order, show }: { order: string[]; show: (id: string) => void } = $props();
	const there = $derived(order.flatMap((id) => marks.list.find((m) => m.id === id) ?? []));
	const lost = $derived(marks.list.filter((m) => !order.includes(m.id)));
</script>

{#snippet sign(m: (typeof marks.list)[number])}
	{#if m.kind === 'BOOKMARK'}
		<Bookmark class="mt-1 size-4 shrink-0 fill-current text-primary" aria-label="Bookmark" />
	{:else}
		<span
			class="mt-1.5 size-3 shrink-0 rounded-full"
			style="background: var(--marker-{m.color || 'yellow'})"
			role="img"
			aria-label="Highlight"
		></span>
	{/if}
{/snippet}
{#snippet about(m: (typeof marks.list)[number])}
	{#if m.note}
		<span class="line-clamp-3 wrap-anywhere whitespace-pre-line text-muted-foreground">
			{m.note}
		</span>
	{/if}
{/snippet}
{#snippet off(id: string)}
	<Button
		variant="ghost"
		size="icon-xs"
		class="mt-0.5 shrink-0 text-muted-foreground"
		aria-label="Remove this mark"
		title="Remove"
		onclick={() => removeMark(id)}
	>
		<X />
	</Button>
{/snippet}

{#if marks.list.length}
	<ul class="max-h-[60dvh] overflow-y-auto p-2" aria-label="Your marks">
		{#each there as m (m.id)}
			<li class="flex items-start gap-1 rounded-lg pr-1.5 hover:bg-muted">
				<button
					type="button"
					class="flex min-w-0 flex-1 items-start gap-3 rounded-lg px-2.5 py-2 text-left text-sm leading-6 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
					onclick={() => show(m.id)}
				>
					{@render sign(m)}
					<span class="min-w-0">
						<span class="line-clamp-2 wrap-anywhere">{m.quote}</span>
						{@render about(m)}
					</span>
				</button>
				<span class="py-1.5">{@render off(m.id)}</span>
			</li>
		{/each}
		{#each lost as m (m.id)}
			<li class="flex items-start gap-1 pr-1.5">
				<div
					class="flex min-w-0 flex-1 items-start gap-3 px-2.5 py-2 text-sm leading-6 text-muted-foreground"
				>
					{@render sign(m)}
					<span class="min-w-0">
						<span class="line-clamp-2 wrap-anywhere">{m.quote}</span>
						{@render about(m)}
						<span class="text-xs">Not in the text any more</span>
					</span>
				</div>
				<span class="py-1.5">{@render off(m.id)}</span>
			</li>
		{/each}
	</ul>
{:else}
	<p class="p-5 text-sm leading-6 text-muted-foreground">
		Choose some words in the text to highlight them, or bookmark the place you’re at.
	</p>
{/if}
