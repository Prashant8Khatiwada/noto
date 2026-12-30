<script lang="ts">
	// A long text as a file, the way Discord shows one: its first lines with a fade, then a bar
	// with its name and size. Expand in place, switch to the source, or open it in a popup. For what was pasted in a box, and what was saved.
	import type { Snippet } from 'svelte';
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import CodeXml from '@lucide/svelte/icons/code-xml';
	import Maximize2 from '@lucide/svelte/icons/maximize-2';
	import X from '@lucide/svelte/icons/x';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { looksLikeMarkdown } from '#lib/markdown.js';
	import { noteLabel, splitNote } from '#lib/reference.js';
	import Markdown from './Markdown.svelte';

	type Props = {
		text: string;
		/** shows a cross on the card */
		onremove?: () => void;
		/** more buttons at the bottom of the popup */
		actions?: Snippet;
	};
	let { text, onremove, actions }: Props = $props();

	let open = $state(false);
	let copied = $state(false);
	let expanded = $state(false);
	let source = $state(false);
	const size = (b: number) => (b < 1024 ? `${b} B` : `${Math.round(b / 1024)} KB`);

	const parts = $derived(splitNote(text.trim()));
	const title = $derived(noteLabel(text.trim()).replace(/^#+\s+|[*`]/g, ''));
	const about = $derived(
		[
			looksLikeMarkdown(text) ? 'Markdown' : 'Text',
			`${text.trim().split(/\s+/).length.toLocaleString()} words`,
			size(new Blob([text]).size),
			...parts.tags.map((t) => `+${t}`)
		].join(' · ')
	);

	async function copy() {
		await navigator.clipboard.writeText(text);
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}
</script>

<div class="w-full max-w-xl overflow-hidden rounded-xl border bg-muted/40">
	<!-- the first lines, formatted or as typed; a fade says there is more -->
	<div
		class={[
			'relative px-4 pt-3',
			expanded ? 'max-h-96 overflow-y-auto pb-3' : 'max-h-36 overflow-hidden'
		]}
	>
		{#if source}
			<pre
				class="font-mono text-[12.5px] leading-5 break-words whitespace-pre-wrap">{text.trim()}</pre>
		{:else}
			<Markdown text={text.trim()} class="text-sm leading-6" />
		{/if}
		{#if !expanded}
			<div
				class="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-muted to-transparent"
			></div>
		{/if}
	</div>

	<div class="flex items-center gap-2 border-t bg-muted/60 px-2 py-1.5">
		<Button
			variant="ghost"
			size="icon-sm"
			aria-label={expanded ? 'Show less' : 'Show all'}
			aria-expanded={expanded}
			onclick={() => (expanded = !expanded)}
		>
			<ChevronDown class={['transition-transform', expanded && 'rotate-180']} />
		</Button>
		<span class="min-w-0 flex-1">
			<span class="block truncate text-sm font-medium">{title}</span>
			<span class="block truncate text-xs text-muted-foreground">{about}</span>
		</span>
		<Button
			variant="ghost"
			size="icon-sm"
			class={source ? 'text-primary' : 'text-muted-foreground'}
			aria-label={source ? 'Show formatted' : 'Show Markdown source'}
			aria-pressed={source}
			title={source ? 'Formatted' : 'Source'}
			onclick={() => (source = !source)}
		>
			<CodeXml />
		</Button>
		<Button
			variant="ghost"
			size="icon-sm"
			class="text-muted-foreground"
			aria-label="Open {title}"
			aria-haspopup="dialog"
			title="Open"
			onclick={() => (open = true)}
		>
			<Maximize2 />
		</Button>
		<Button
			variant="ghost"
			size="icon-sm"
			class="text-muted-foreground"
			aria-label="Copy Markdown"
			title="Copy"
			onclick={copy}
		>
			{#if copied}<Check />{:else}<Copy />{/if}
		</Button>
		{#if onremove}
			<Button
				variant="ghost"
				size="icon-sm"
				class="text-muted-foreground"
				aria-label="Remove {title}"
				title="Remove"
				onclick={onremove}
			>
				<X />
			</Button>
		{/if}
	</div>
</div>

<Dialog.Root bind:open>
	<Dialog.Content size="xl">
		<Dialog.Header>
			<Dialog.Title class="pr-10 text-xl leading-7 tracking-tight break-words">
				{title}
			</Dialog.Title>
			<p class="text-sm text-muted-foreground">{about}</p>
		</Dialog.Header>
		<Dialog.Body>
			<Markdown text={parts.title ? parts.text : text} class="text-[15px] leading-7" />
		</Dialog.Body>
		<Dialog.Footer>
			<Button variant="outline" onclick={copy}>
				{#if copied}<Check /> Copied{:else}<Copy /> Copy Markdown{/if}
			</Button>
			{@render actions?.()}
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
