<script lang="ts">
	// A text field with suggestions: type anything, or pick one from the list.
	// The list opens on a click, on typing or with the arrow keys, never on focus
	// alone: closing it gives the focus back to the field, which would reopen it.
	import { tick } from 'svelte';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import Check from '@lucide/svelte/icons/check';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { cn } from '#lib/utils.js';

	let {
		value = $bindable(''),
		suggestions,
		name,
		placeholder,
		id,
		class: className,
		inputClass
	}: {
		value?: string;
		suggestions: string[];
		name?: string;
		placeholder?: string;
		id?: string;
		class?: string;
		inputClass?: string;
	} = $props();

	const listId = $props.id();
	let open = $state(false);
	let at = $state(-1); // the option the arrow keys are on
	let input = $state<HTMLInputElement | null>(null);
	const shown = $derived.by(() => {
		const q = value.trim().toLowerCase();
		const hits = suggestions.filter((s) => s.toLowerCase().includes(q));
		// when the value is already one of them, show the whole list
		return suggestions.includes(value) || !hits.length ? suggestions : hits;
	});

	function show() {
		if (!suggestions.length) return;
		at = shown.indexOf(value);
		open = true;
	}
	function pick(s: string) {
		value = s;
		open = false;
		input?.focus();
	}
	async function move(by: number) {
		if (!open) show();
		else at = (at + by + shown.length) % shown.length;
		await tick();
		document.getElementById(`${listId}-${at}`)?.scrollIntoView({ block: 'nearest' });
	}
	function onkeydown(e: KeyboardEvent) {
		if (e.isComposing) return;
		if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
			e.preventDefault();
			void move(e.key === 'ArrowDown' ? 1 : -1);
		} else if (e.key === 'Enter' && open && shown[at]) {
			e.preventDefault(); // choose, don't send the form
			pick(shown[at]);
		} else if (e.key === 'Escape' && open) {
			e.stopPropagation(); // close the list, not the dialog it's in
			open = false;
		} else if (e.key === 'Tab') open = false;
	}
</script>

<Popover.Root bind:open>
	<div class={cn('relative', className)}>
		<Input
			{id}
			{name}
			bind:ref={input}
			bind:value
			{placeholder}
			autocomplete="off"
			spellcheck="false"
			class={cn('pr-9', inputClass)}
			role="combobox"
			aria-autocomplete="list"
			aria-expanded={open}
			aria-controls={listId}
			aria-activedescendant={open && at >= 0 ? `${listId}-${at}` : undefined}
			onclick={() => (open ? undefined : show())}
			oninput={() => {
				open = suggestions.length > 0;
				at = -1;
			}}
			{onkeydown}
		/>
		<Popover.Trigger
			type="button"
			class="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
			aria-label="Show suggestions"
			tabindex={-1}
			disabled={!suggestions.length}
			onclick={() => input?.focus()}
		>
			<ChevronDown class="size-4" />
		</Popover.Trigger>
	</div>
	<Popover.Content
		class="max-h-64 w-(--bits-popover-anchor-width) min-w-48 overflow-y-auto p-1"
		align="start"
		customAnchor={input}
		trapFocus={false}
		onOpenAutoFocus={(e: Event) => e.preventDefault()}
		onCloseAutoFocus={(e: Event) => e.preventDefault()}
		onInteractOutside={(e: Event) => {
			// a click in the field itself keeps the list
			if (input?.contains(e.target as Node)) e.preventDefault();
		}}
	>
		<ul role="listbox" id={listId}>
			{#each shown as s, i (s)}
				<li role="option" id="{listId}-{i}" aria-selected={s === value}>
					<button
						type="button"
						tabindex={-1}
						class={cn(
							'flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-muted',
							i === at && 'bg-muted',
							inputClass
						)}
						onclick={() => pick(s)}
					>
						<span class="truncate">{s}</span>
						{#if s === value}<Check class="size-4 shrink-0 text-primary" />{/if}
					</button>
				</li>
			{/each}
		</ul>
	</Popover.Content>
</Popover.Root>
