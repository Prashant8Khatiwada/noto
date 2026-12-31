<script lang="ts">
	// A text among other things. A short one is simply there; of a long one, such as pasted
	// documentation, only the beginning, and the rest opens in the reader.
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Markdown from '#lib/components/items/Markdown.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { beginning, isLong, placesOf, splitDocument, withoutContents } from '#lib/docs.js';
	import { minutesToRead } from '#lib/components/reader/pace.svelte.js';
	import { cn } from '#lib/utils.js';
	import { read } from './reader.svelte.js';

	type Props = {
		text: string;
		/** at the top of the reader; otherwise the text's own heading */
		title?: string;
		class?: string;
		filesBase?: string;
		plainTags?: boolean;
		/** what it is, so its highlights stay with it: note:<id> or node:<id> */
		doc?: string;
	};
	let { text, title, class: className, filesBase, plainTags, doc }: Props = $props();
	const long = $derived(isLong(text));

	const own = $derived(splitDocument(text));
	const find = $derived(long ? placesOf(title ? text : own.text) : () => undefined);
	const place = (href: string) => (find(href) === undefined ? undefined : () => open(href));

	function open(at?: string) {
		read({
			kind: 'text',
			title: title || own.title || 'Note',
			text: title ? text : own.text,
			filesBase,
			plainTags,
			at,
			doc
		});
	}
</script>

{#if long}
	<div class={className} data-long-text>
		<div class="max-h-72 overflow-hidden mask-b-from-60%">
			<Markdown text={beginning(withoutContents(text))} {filesBase} {plainTags} {place} />
		</div>
		<Button variant="outline" size="sm" class="mt-2 no-underline" onclick={() => open()}>
			<BookOpen /> Read all of it
			<span class="font-normal text-muted-foreground">{minutesToRead(text, doc)} min</span>
		</Button>
	</div>
{:else}
	<Markdown {text} class={cn(className)} {filesBase} {plainTags} />
{/if}
