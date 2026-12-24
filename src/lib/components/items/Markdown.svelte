<script lang="ts">
	// Shows a note's text with its Markdown formatting. Built from elements, never raw HTML.
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import { isSimple, parseMarkdown, type Inline } from '#lib/markdown.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { cn } from '#lib/utils.js';
	import { resolve } from '$app/paths';

	let {
		text,
		class: className,
		filesBase = '/files/',
		plainTags = false
	}: {
		text: string;
		class?: string;
		/** where /files/… points; a share link serves its files from its own address */
		filesBase?: string;
		/** tags as text, not links (pages for people without Knowledge) */
		plainTags?: boolean;
	} = $props();
	const file = (url: string) => (url.startsWith('/files/') ? filesBase + url.slice(7) : url);
	const blocks = $derived(parseMarkdown(text));

	let copied = $state<number | null>(null);
	async function copy(i: number, value: string) {
		await navigator.clipboard.writeText(value);
		copied = i;
		setTimeout(() => (copied = null), 1500);
	}
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- links to other sites, not app routes -->
{#snippet inline(
	nodes: Inline[]
)}{#each nodes as n, i (i)}{#if n.t === 'text'}{n.v}{:else if n.t === 'code'}<code
				class="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]"
			>
				{n.v}
			</code>{:else if n.t === 'b'}<strong class="font-semibold">
				{@render inline(n.c)}
			</strong>{:else if n.t === 'i'}<em>{@render inline(n.c)}</em>{:else if n.t === 'link'}<a
				href={file(n.href)}
				target="_blank"
				rel="noopener noreferrer nofollow"
				class="text-primary underline decoration-primary/30 underline-offset-2 hover:decoration-primary"
				onclick={(e) => e.stopPropagation()}
			>
				{@render inline(n.c)}
			</a>{:else if n.t === 'img'}<a
				href={file(n.src)}
				target="_blank"
				rel="noopener"
				class="my-1 block w-fit"
				onclick={(e) => e.stopPropagation()}
			>
				<img
					src={file(n.src)}
					alt={n.alt}
					loading="lazy"
					class="max-h-80 max-w-full rounded-lg border object-contain"
				/>
			</a>{:else if n.t === 'tag' && plainTags}<span
				class="rounded-md bg-primary/10 px-1.5 py-0.5 text-[0.85em] font-medium text-primary"
			>
				+{n.v}
			</span>{:else if n.t === 'tag'}<a
				href="{resolve('/(app)/knowledge')}?tag={n.v}"
				class="rounded-md bg-primary/10 px-1.5 py-0.5 text-[0.85em] font-medium text-primary hover:bg-primary/15"
				onclick={(e) => e.stopPropagation()}
			>
				+{n.v}
			</a>{/if}{/each}{/snippet}

{#snippet lines(rows: Inline[][])}{#each rows as row, i (i)}{#if i}<br />{/if}{@render inline(
			row
		)}{/each}{/snippet}

{#if isSimple(blocks) && blocks[0].t === 'p'}
	<p class={cn('break-words', className)}>{@render inline(blocks[0].lines[0])}</p>
{:else}
	<div class={cn('grid gap-2 break-words', className)}>
		{#each blocks as b, bi (bi)}
			{#if b.t === 'h'}
				{#if b.level === 1}
					<h3 class="text-lg leading-7 font-semibold tracking-tight">{@render inline(b.c)}</h3>
				{:else if b.level === 2}
					<h4 class="text-base font-semibold">{@render inline(b.c)}</h4>
				{:else}
					<h5 class="font-semibold">{@render inline(b.c)}</h5>
				{/if}
			{:else if b.t === 'p'}
				<p>{@render lines(b.lines)}</p>
			{:else if b.t === 'ul'}
				<ul class="grid list-disc gap-0.5 pl-5 marker:text-muted-foreground">
					{#each b.items as item, i (i)}
						{@const first = item[0]}
						{@const box = first?.t === 'text' ? /^\[([ x]?)\]\s+/i.exec(first.v) : null}
						{#if box && first?.t === 'text'}
							<!-- a checklist, for reading -->
							<li class="flex list-none gap-2.5" style:margin-left="{b.levels[i] * 1.25 - 1.25}rem">
								<Checkbox
									checked={!!box[1].trim()}
									disabled
									aria-label={box[1].trim() ? 'Done' : 'Not done'}
									class="mt-1.5 shrink-0 disabled:opacity-100"
								/>
								<span>
									{@render inline([
										{ ...first, v: first.v.slice(box[0].length) },
										...item.slice(1)
									])}
								</span>
							</li>
						{:else}
							<li style:margin-left="{b.levels[i] * 1.25}rem">{@render inline(item)}</li>
						{/if}
					{/each}
				</ul>
			{:else if b.t === 'ol'}
				<ol
					class="grid list-decimal gap-0.5 pl-5 marker:text-muted-foreground"
					start={b.start}
					style:margin-left="{b.level * 1.25}rem"
				>
					{#each b.items as item, i (i)}<li>{@render inline(item)}</li>{/each}
				</ol>
			{:else if b.t === 'quote'}
				<blockquote class="border-l-2 pl-3 text-muted-foreground">
					{@render lines(b.lines)}
				</blockquote>
			{:else if b.t === 'hr'}
				<hr class="my-1 border-border" />
			{:else}
				<div
					class="group/code relative overflow-hidden rounded-lg border bg-muted/50 text-sm no-underline"
				>
					<div
						class="flex items-center justify-between border-b px-3 py-1 text-xs text-muted-foreground"
					>
						<span class="font-mono">{b.lang || 'code'}</span>
						<button
							type="button"
							class="flex items-center gap-1 rounded px-1.5 py-0.5 hover:bg-muted hover:text-foreground"
							onclick={() => copy(bi, b.v)}
						>
							{#if copied === bi}<Check class="size-3.5" /> Copied{:else}<Copy class="size-3.5" /> Copy{/if}
						</button>
					</div>
					<pre class="overflow-x-auto p-3 font-mono text-[13px] leading-5"><code>{b.v}</code></pre>
				</div>
			{/if}
		{/each}
	</div>
{/if}
