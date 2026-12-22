<script lang="ts">
	// A plain writing box that knows Markdown: "/" opens headings, lists, code;
	// Enter continues lists and code blocks; Enter on a plain line calls onsubmit.
	import { tick } from 'svelte';
	import {
		autoBox,
		enterAction,
		findTrigger,
		matchCommands,
		type Trigger
	} from '#lib/capture/editor.js';
	import { cn } from '#lib/utils.js';
	import { filesOf, uploadAsMarkdown } from './upload.js';

	let {
		value = $bindable(''),
		name,
		placeholder,
		label,
		rows = 2,
		autofocus = false,
		class: className,
		onsubmit,
		oncancel
	}: {
		value?: string;
		name?: string;
		placeholder?: string;
		label: string;
		rows?: number;
		autofocus?: boolean;
		class?: string;
		/** Enter on a plain line; without it, Enter always adds a line */
		onsubmit?: () => void;
		oncancel?: () => void;
	} = $props();

	let el = $state<HTMLTextAreaElement>();
	let trigger = $state<Trigger | null>(null);
	let active = $state(0);
	const menu = $derived(trigger?.kind === 'command' ? matchCommands(trigger.query) : []);

	const update = () => {
		if (el) trigger = findTrigger(value.slice(0, el.selectionStart));
		active = 0;
	};

	async function replace(from: number, insert: string) {
		if (!el) return;
		const caret = el.selectionStart;
		const at = insert.indexOf('|');
		const clean = insert.replace('|', '');
		value = value.slice(0, from) + clean + value.slice(caret);
		await tick();
		const pos = from + (at < 0 ? clean.length : at);
		el.setSelectionRange(pos, pos);
		el.focus();
	}

	function onkeydown(e: KeyboardEvent) {
		if (e.isComposing || !el) return;
		if (e.key === '[' && el.selectionStart === el.selectionEnd) {
			const caret = el.selectionStart;
			if (autoBox(value.slice(0, caret))) {
				e.preventDefault();
				void replace(caret, '[ ] |');
				return;
			}
		}
		if (menu.length) {
			if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
				e.preventDefault();
				active = (active + (e.key === 'ArrowDown' ? 1 : menu.length - 1)) % menu.length;
				return;
			}
			if ((e.key === 'Enter' && !e.shiftKey) || e.key === 'Tab') {
				e.preventDefault();
				const t = trigger!;
				trigger = null;
				void replace(t.start, menu[active].insert);
				return;
			}
		}
		if (e.key === 'Escape') {
			if (trigger) trigger = null;
			else oncancel?.();
			return;
		}
		if (e.key === 'Enter' && !e.shiftKey) {
			const action = e.metaKey || e.ctrlKey ? 'save' : enterAction(value, el.selectionStart);
			if (action === 'newline' || (action === 'save' && !onsubmit)) return;
			e.preventDefault();
			if (action === 'save') onsubmit?.();
			else if ('insert' in action) void replace(el.selectionStart, action.insert);
			else void replace(el.selectionStart - action.endList, '');
		}
	}

	// pasted or dropped files become an image or a link in the text
	async function addFiles(e: ClipboardEvent | DragEvent) {
		const files = filesOf(e);
		if (!files.length || !el) return;
		e.preventDefault();
		for (const file of files) {
			const md = await uploadAsMarkdown(file);
			if (md) await replace(el.selectionStart, `${md} |`);
		}
	}

	$effect(() => {
		if (autofocus) el?.focus();
	});
	$effect(() => {
		void value;
		if (!el) return;
		el.style.height = 'auto';
		el.style.height = `${Math.min(el.scrollHeight, 360)}px`;
	});
</script>

<div class="relative">
	<textarea
		bind:this={el}
		bind:value
		{name}
		{rows}
		{placeholder}
		aria-label={label}
		class={cn(
			'block w-full resize-none rounded-lg border border-input bg-transparent px-3 py-2 text-sm transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30',
			className
		)}
		{onkeydown}
		onpaste={addFiles}
		ondrop={addFiles}
		oninput={update}
		onclick={update}
		onblur={() => setTimeout(() => (trigger = null), 150)}></textarea>
	{#if menu.length}
		<ul
			class="absolute top-full left-0 z-50 mt-1 max-h-64 w-60 overflow-y-auto rounded-lg border bg-popover p-1 text-sm text-popover-foreground shadow-md"
			role="listbox"
			aria-label="Commands"
		>
			{#each menu as c, i (c.key)}
				<li role="option" aria-selected={i === active}>
					<button
						type="button"
						class={cn(
							'flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left',
							i === active ? 'bg-accent text-accent-foreground' : 'hover:bg-muted'
						)}
						onmousedown={(e) => {
							e.preventDefault();
							const t = trigger!;
							trigger = null;
							void replace(t.start, c.insert);
						}}
					>
						<span
							class="grid h-5 min-w-6 place-items-center rounded border bg-muted px-1 font-mono text-[11px] text-muted-foreground"
						>
							{c.hint}
						</span>
						{c.label}
					</button>
				</li>
			{/each}
		</ul>
	{/if}
</div>
