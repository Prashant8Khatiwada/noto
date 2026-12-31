<script lang="ts">
	// A blank page: a title, the text, and above it buttons for what the text can have. The same
	// writing box as everywhere, so "/" and pasting work too.
	import Bold from '@lucide/svelte/icons/bold';
	import CodeXml from '@lucide/svelte/icons/code-xml';
	import Heading1 from '@lucide/svelte/icons/heading-1';
	import Heading2 from '@lucide/svelte/icons/heading-2';
	import ImagePlus from '@lucide/svelte/icons/image-plus';
	import Italic from '@lucide/svelte/icons/italic';
	import List from '@lucide/svelte/icons/list';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import ListOrdered from '@lucide/svelte/icons/list-ordered';
	import Minus from '@lucide/svelte/icons/minus';
	import Quote from '@lucide/svelte/icons/quote';
	import Table from '@lucide/svelte/icons/table';
	import RichText from '#lib/components/editor/RichText.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { Format, RichTextApi } from '#lib/editor/types.js';
	import { cn } from '#lib/utils.js';

	type Props = {
		text: string;
		title: string;
		uploading: number;
		stop: string;
		onsubmit: () => void;
	};
	let {
		text = $bindable(),
		title = $bindable(),
		uploading = $bindable(),
		stop,
		onsubmit
	}: Props = $props();

	let box = $state<RichTextApi>();
	let input = $state<HTMLInputElement>();
	const tools: { what: Format; label: string; icon: typeof Bold }[][] = [
		[
			{ what: 'h1', label: 'Heading', icon: Heading1 },
			{ what: 'h2', label: 'Smaller heading', icon: Heading2 },
			{ what: 'bold', label: 'Bold', icon: Bold },
			{ what: 'italic', label: 'Italic', icon: Italic }
		],
		[
			{ what: 'ul', label: 'List', icon: List },
			{ what: 'ol', label: 'Numbered list', icon: ListOrdered },
			{ what: 'todo', label: 'Checklist', icon: ListChecks },
			{ what: 'quote', label: 'Quote', icon: Quote }
		],
		[
			{ what: 'code', label: 'Code', icon: CodeXml },
			{ what: 'table', label: 'Table', icon: Table },
			{ what: 'hr', label: 'Divider', icon: Minus }
		]
	];
</script>

<div class="rounded-2xl border border-border/70 bg-card">
	<!-- a click on a button leaves the selection where it is -->
	<div
		role="toolbar"
		aria-label="Formatting"
		tabindex="-1"
		class="sticky top-14 z-10 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-t-2xl border-b bg-card px-3 py-2"
		onmousedown={(e) => e.preventDefault()}
	>
		{#each tools as group, i (i)}
			<span class="flex items-center gap-0.5">
				{#each group as t (t.what)}
					{@const on = box?.active.includes(t.what) ?? false}
					<Button
						variant="ghost"
						size="icon-sm"
						class={cn('text-muted-foreground', on && 'bg-accent text-accent-foreground')}
						aria-label={t.label}
						title={t.label}
						aria-pressed={on}
						onclick={() => box?.format(t.what)}
					>
						<t.icon />
					</Button>
				{/each}
			</span>
		{/each}
		<Button variant="ghost" size="sm" class="text-muted-foreground" onclick={() => input?.click()}>
			<ImagePlus /> Picture
		</Button>
		{#if uploading}
			<span class="text-sm text-muted-foreground" role="status">Adding it…</span>
		{/if}
		<input
			bind:this={input}
			type="file"
			hidden
			multiple
			accept="image/png,image/jpeg,image/gif,image/webp"
			onchange={(e) => {
				void box?.insertFiles([...(e.currentTarget.files ?? [])]);
				e.currentTarget.value = '';
			}}
		/>
	</div>
	<div class="mx-auto max-w-3xl px-6 py-7 sm:px-10 sm:py-9">
		<input
			bind:value={title}
			maxlength={120}
			autocomplete="off"
			aria-label="Title"
			placeholder={stop}
			class="block w-full bg-transparent text-2xl leading-8 font-semibold tracking-tight outline-none placeholder:text-muted-foreground/60"
			onkeydown={(e) => {
				if (e.key !== 'Enter' || e.isComposing) return;
				e.preventDefault();
				box?.focus();
			}}
		/>
		<div class="mt-5">
			<RichText
				bind:value={text}
				bind:api={box}
				bind:uploading
				label="Your page"
				placeholder="Write about this stop, any way you like"
				enterSaves={false}
				autofocus
				{onsubmit}
				class="rich-page min-h-72 text-base leading-7"
			/>
		</div>
	</div>
</div>
