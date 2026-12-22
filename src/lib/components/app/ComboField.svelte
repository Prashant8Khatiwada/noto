<script lang="ts">
	// A text field with suggestions: type anything, or pick one from the list.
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

	let open = $state(false);
	const shown = $derived.by(() => {
		const q = value.trim().toLowerCase();
		const hits = suggestions.filter((s) => s.toLowerCase().includes(q));
		// when the value is already one of them, show the whole list
		return suggestions.includes(value) || !hits.length ? suggestions : hits;
	});
</script>

<Popover.Root bind:open>
	<div class={cn('relative', className)}>
		<Input
			{id}
			{name}
			bind:value
			{placeholder}
			autocomplete="off"
			spellcheck="false"
			class={cn('pr-9', inputClass)}
			onfocus={() => suggestions.length && (open = true)}
			oninput={() => (open = suggestions.length > 0)}
			onkeydown={(e: KeyboardEvent) => e.key === 'Escape' && (open = false)}
		/>
		<Popover.Trigger
			type="button"
			class="absolute top-1/2 right-1.5 flex size-6 -translate-y-1/2 items-center justify-center rounded text-muted-foreground hover:bg-muted hover:text-foreground"
			aria-label="Show suggestions"
			disabled={!suggestions.length}
		>
			<ChevronDown class="size-4" />
		</Popover.Trigger>
	</div>
	<Popover.Content
		class="max-h-64 w-(--bits-popover-anchor-width) min-w-48 overflow-y-auto p-1"
		align="start"
		trapFocus={false}
		onOpenAutoFocus={(e: Event) => e.preventDefault()}
	>
		<ul role="listbox">
			{#each shown as s (s)}
				<li role="option" aria-selected={s === value}>
					<button
						type="button"
						class="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left font-mono text-sm hover:bg-muted"
						onclick={() => {
							value = s;
							open = false;
						}}
					>
						{s}
						{#if s === value}<Check class="size-4 text-primary" />{/if}
					</button>
				</li>
			{/each}
		</ul>
	</Popover.Content>
</Popover.Root>
