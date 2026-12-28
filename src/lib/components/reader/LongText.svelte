<script lang="ts">
	// A text among other things. A short one is simply there; of a long one, such as pasted
	// documentation, only the beginning, and the rest opens in the reader.
	import BookOpen from '@lucide/svelte/icons/book-open';
	import Markdown from '#lib/components/items/Markdown.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { beginning, isLong, minutesToRead, splitDocument } from '#lib/docs.js';
	import { cn } from '#lib/utils.js';
	import { read } from './reader.svelte.js';

	type Props = {
		text: string;
		/** at the top of the reader; otherwise the text's own heading */
		title?: string;
		class?: string;
		filesBase?: string;
		plainTags?: boolean;
	};
	let { text, title, class: className, filesBase, plainTags }: Props = $props();
	const long = $derived(isLong(text));

	function open() {
		const own = splitDocument(text);
		read({
			kind: 'text',
			title: title || own.title || 'Note',
			text: title ? text : own.text,
			filesBase,
			plainTags
		});
	}
</script>

{#if long}
	<div class={className} data-long-text>
		<div class="max-h-72 overflow-hidden mask-b-from-60%">
			<Markdown text={beginning(text)} {filesBase} {plainTags} />
		</div>
		<Button variant="outline" size="sm" class="mt-2 no-underline" onclick={open}>
			<BookOpen /> Read all of it
			<span class="font-normal text-muted-foreground">{minutesToRead(text)} min</span>
		</Button>
	</div>
{:else}
	<Markdown {text} class={cn(className)} {filesBase} {plainTags} />
{/if}
