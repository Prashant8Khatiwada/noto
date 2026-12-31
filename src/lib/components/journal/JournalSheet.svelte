<script lang="ts">
	// A page of the journal as it reads. While it's being written, a part can be clicked to go
	// back to its question.
	import Markdown from '#lib/components/items/Markdown.svelte';
	import type { Article } from '#lib/journal.js';
	import { cn } from '#lib/utils.js';
	import { longDayLabel, type Day } from '#lib/utils/day.js';

	type Props = {
		article: Article;
		stop: string;
		place: number;
		day?: Day;
		photo?: string | null;
		/** goes to the question of a part; also 'quote' and 'title' */
		onpick?: (what: string) => void;
	};
	let { article, stop, place, day, photo, onpick }: Props = $props();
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
	class="max-w-3xl rounded-2xl border bg-card px-6 py-8 sm:px-12 sm:py-12"
	data-reading
	data-journal-sheet
>
	<p class="font-hand text-[17px] leading-6 text-primary">
		{article.title === stop ? `Stop ${place}` : stop}
	</p>
	<div class="relative mt-2">
		{@render pick('title', 'the title')}
		<h2 class="font-hand text-3xl leading-10 font-bold text-balance sm:text-4xl sm:leading-12">
			{article.title}
		</h2>
	</div>
	{#if day}<p class="mt-2 text-sm text-muted-foreground">
			{longDayLabel(day)}, {day.slice(0, 4)}
		</p>{/if}
	{#if photo}
		<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved where it's given -->
		<a href={photo} data-picture target="_blank" rel="noopener" class="mt-7 block cursor-zoom-in">
			<img src={photo} alt="" class="max-h-120 w-full rounded-xl border object-cover" />
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{/if}
	<div class="mt-7 grid gap-7">
		{#each article.parts as p (p.ask)}
			<section class="relative">
				{#if p.heading}<h3 class="mb-1.5 text-base font-semibold">{p.heading}</h3>{/if}
				<Markdown
					text={p.text}
					plainTags
					class={cn('text-[17px] leading-8', !p.heading && 'text-[19px]')}
				/>
				{@render pick(p.ask, p.heading || 'how it began')}
			</section>
		{/each}
		{#if article.quote}
			<blockquote class="relative border-l-3 border-road py-1 pl-5">
				{@render pick('quote', 'the advice')}
				<p class="font-hand text-2xl leading-9">{article.quote}</p>
			</blockquote>
		{/if}
		{#if empty}
			<p class="text-[17px] leading-8 text-muted-foreground">
				Your answers turn into a page here, while you write.
			</p>
		{/if}
	</div>
</article>
