<script lang="ts">
	// A page of the journal as it reads. While it's being written it has its title too, and a
	// part can be clicked to go back to its question; once saved the title is the page's own.
	import Markdown from '#lib/components/items/Markdown.svelte';
	import { FREE, type Article } from '#lib/journal.js';

	type Props = {
		article: Article;
		stop: string;
		place: number;
		photo?: string | null;
		/** goes to the question of a part; also 'quote' and 'title' */
		onpick?: (what: string) => void;
	};
	let { article, stop, place, photo, onpick }: Props = $props();
	/** a picture in the text is shown there */
	const top = $derived(article.parts.some((p) => photo && p.text.includes(photo)) ? null : photo);
	const empty = $derived(!article.parts.length && !article.quote && !photo);
</script>

{#snippet pick(what: string, name: string)}
	{#if onpick}
		<button
			type="button"
			class="absolute -inset-x-3 -inset-y-2 rounded-lg outline-none hover:bg-primary/5 focus-visible:ring-3 focus-visible:ring-ring/50"
			aria-label="Change: {name}"
			onclick={() => onpick(what)}
		></button>
	{/if}
{/snippet}

<article
	class="rounded-2xl border border-border/70 bg-card p-6 sm:p-8 lg:p-10"
	data-reading
	data-journal-sheet
>
	<!-- lines stay short enough to read, however wide the card is -->
	<div class="mx-auto grid max-w-2xl gap-8">
		{#if onpick}
			<div>
				<p class="text-sm leading-6 text-muted-foreground">
					{article.title === stop ? `Stop ${place}` : stop}
				</p>
				<div class="relative mt-1">
					{@render pick('title', 'the title')}
					<h2 class="text-2xl leading-8 font-semibold tracking-tight text-balance">
						{article.title}
					</h2>
				</div>
			</div>
		{/if}
		{#if top}
			<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved where it's given -->
			<a href={top} data-picture target="_blank" rel="noopener" class="block cursor-zoom-in">
				<img src={top} alt="" class="max-h-96 w-full rounded-xl border object-cover" />
			</a>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		{/if}
		{#each article.parts as p (p.ask)}
			<section class="relative">
				{#if p.heading}<h2 class="mb-1.5 text-sm font-semibold">{p.heading}</h2>{/if}
				<Markdown text={p.text} plainTags doc={p.ask === FREE} class="text-base leading-7" />
				{@render pick(p.ask, p.heading || 'how it began')}
			</section>
		{/each}
		{#if article.quote}
			<blockquote class="relative border-l-2 border-primary pl-4">
				{@render pick('quote', 'the advice')}
				<p class="text-lg leading-8 font-medium">{article.quote}</p>
			</blockquote>
		{/if}
		{#if empty}
			<p class="text-[15px] leading-7 text-muted-foreground">
				Your answers turn into a page here, while you write.
			</p>
		{/if}
	</div>
</article>
