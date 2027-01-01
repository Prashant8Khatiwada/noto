<script lang="ts">
	// Shows a note's text with its Markdown formatting. Built from elements, never raw HTML.
	import {
		isSimple,
		parseMarkdown,
		pdfOf,
		pictureStyle,
		plain,
		videoCard,
		type Inline
	} from '#lib/markdown.js';
	import { videoOf } from '#lib/video.js';
	import Play from '@lucide/svelte/icons/play';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import CodeBlock from './CodeBlock.svelte';
	import PdfCard from './PdfCard.svelte';
	import VideoCard from './VideoCard.svelte';
	import { cn } from '#lib/utils.js';
	import { resolve } from '$app/paths';

	let {
		text,
		class: className,
		filesBase = '/files/',
		plainTags = false,
		doc = false,
		place
	}: {
		text: string;
		class?: string;
		/** where /files/… points; a share link serves its files from its own address */
		filesBase?: string;
		/** tags as text, not links (pages for people without Knowledge) */
		plainTags?: boolean;
		/** as a page of documentation: larger headings; with `place` they can be jumped to (#doc-3) */
		doc?: boolean;
		/** the way to a heading of this text (#lists); without one, a link to it is only words */
		place?: (href: string) => (() => void) | undefined;
	} = $props();
	const file = (url: string) => (url.startsWith('/files/') ? filesBase + url.slice(7) : url);
	const blocks = $derived(parseMarkdown(text));
	const isCard = (nodes: Inline[], i: number) =>
		!!nodes[i] && (!!pdfOf(nodes[i]) || videoCard(nodes, i) !== null);
	/** Is there text right before or after a picture? It gets a line of its own; pictures share one. */
	function words(nodes: Inline[], i: number, step: 1 | -1) {
		let to = i + step;
		const next = nodes[to];
		if (next?.t === 'text' && !next.v.trim()) to += step;
		return !!nodes[to] && nodes[to].t !== 'img' && !isCard(nodes, to);
	}
	/** A card has a line of its own already: no break between it and the next line. */
	function besideCard(rows: Inline[][], i: number) {
		const seen = (row: Inline[]) => row.filter((n) => n.t !== 'text' || n.v.trim());
		const above = seen(rows[i - 1]);
		return isCard(above, above.length - 1) || isCard(seen(rows[i]), 0);
	}
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- links to other sites, not app routes -->
{#snippet inline(
	nodes: Inline[],
	cards = false
)}{#each nodes as n, i (i)}{#if n.t === 'text'}{n.v}{:else if n.t === 'code'}<code
				class="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em]"
			>
				{n.v}
			</code>{:else if n.t === 'b'}<strong class="font-semibold">
				{@render inline(n.c)}
			</strong>{:else if n.t === 'i'}<em>{@render inline(n.c)}</em>{:else if n.t === 's'}<s>
				{@render inline(n.c)}
			</s>{:else if n.t === 'link' && n.href.startsWith('#')}{@const go = place?.(n.href)}{#if go}<a
					href={n.href}
					class="text-primary underline decoration-primary/30 underline-offset-2 hover:decoration-primary"
					onclick={(e) => {
						e.preventDefault();
						e.stopPropagation();
						go();
					}}
				>
					{@render inline(n.c)}
				</a>{:else}{@render inline(n.c)}{/if}{:else if n.t === 'link' && pdfOf(n)}<PdfCard
				href={file(n.href)}
				name={pdfOf(n) ?? ''}
			/>{:else if n.t === 'link' && cards && videoCard(nodes, i) !== null}<VideoCard
				href={n.href}
				name={videoCard(nodes, i) ?? ''}
			/>{:else if n.t === 'link'}{@const video = !!videoOf(n.href)}<a
				href={file(n.href)}
				target="_blank"
				rel="noopener noreferrer nofollow"
				data-video={video ? plain(n.c) : undefined}
				title={video ? 'Play it here' : undefined}
				class="text-primary underline decoration-primary/30 underline-offset-2 hover:decoration-primary"
				onclick={(e) => e.stopPropagation()}
			>
				{#if video}<Play
						class="mr-1 inline size-[0.85em] fill-current align-[-0.05em]"
						aria-hidden="true"
					/>{/if}{@render inline(n.c)}
			</a>{:else if n.t === 'img'}{#if words(nodes, i, -1)}<br />{/if}<a
				href={file(n.src)}
				target="_blank"
				rel="noopener"
				title="Look at it"
				data-picture
				class="my-1 mr-2 inline-block w-fit max-w-full cursor-zoom-in align-top"
				onclick={(e) => e.stopPropagation()}
			>
				<img
					src={file(n.src)}
					alt={n.alt}
					loading="lazy"
					style={pictureStyle(n, doc ? undefined : 192)}
					style:min-width={doc && n.w ? `min(${n.w}px, 12rem)` : undefined}
					class="{doc ? 'max-h-120' : 'max-h-48'} max-w-full rounded-lg border object-contain"
				/>
			</a>{#if words(nodes, i, 1)}<br />{/if}{:else if n.t === 'tag' && plainTags}<span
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

{#snippet lines(rows: Inline[][])}{#each rows as row, i (i)}{#if i && !besideCard(rows, i)}<br
			/>{/if}{@render inline(row, true)}{/each}{/snippet}

{#if isSimple(blocks) && blocks[0].t === 'p' && !doc}
	<p class={cn('break-words', className)}>{@render inline(blocks[0].lines[0], true)}</p>
{:else}
	<div
		class={cn('grid grid-cols-[minmax(0,1fr)] gap-2 break-words', doc && 'doc gap-5', className)}
	>
		{#each blocks as b, bi (bi)}
			{#if b.t === 'h'}
				{#if b.level === 1}
					<h3
						id={doc && place ? `doc-${bi}` : undefined}
						class={cn(
							'text-lg leading-7 font-semibold tracking-tight',
							doc && 'text-[1.45em] leading-[1.35]'
						)}
					>
						{@render inline(b.c)}
					</h3>
				{:else if b.level === 2}
					<h4
						id={doc && place ? `doc-${bi}` : undefined}
						class={cn(
							'text-base font-semibold',
							doc && 'text-[1.22em] leading-[1.4] tracking-tight'
						)}
					>
						{@render inline(b.c)}
					</h4>
				{:else}
					<h5
						id={doc && place ? `doc-${bi}` : undefined}
						class={cn('font-semibold', doc && 'text-[1.08em] leading-normal')}
					>
						{@render inline(b.c)}
					</h5>
				{/if}
			{:else if b.t === 'p'}
				<!-- a line in bold may be a heading in the contents -->
				<p id={doc && place ? `doc-${bi}` : undefined}>{@render lines(b.lines)}</p>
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
			{:else if b.t === 'table'}
				<div class="overflow-x-auto rounded-lg border">
					<table
						class={cn(
							'w-full border-collapse text-sm leading-6',
							doc && 'text-[0.9em] leading-relaxed'
						)}
					>
						<thead class="bg-muted/50">
							<tr>
								{#each b.head as cell, i (i)}
									<th class="px-3 py-1.5 text-left font-semibold" style:text-align={b.align[i]}>
										{@render inline(cell)}
									</th>
								{/each}
							</tr>
						</thead>
						<tbody>
							{#each b.rows as row, r (r)}
								<tr class="border-t">
									{#each row as cell, i (i)}
										<td class="px-3 py-1.5 align-top" style:text-align={b.align[i]}>
											{@render inline(cell)}
										</td>
									{/each}
								</tr>
							{/each}
						</tbody>
					</table>
				</div>
			{:else}
				<CodeBlock code={b.v} lang={b.lang} />
			{/if}
		{/each}
	</div>
{/if}
