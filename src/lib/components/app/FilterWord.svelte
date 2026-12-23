<script lang="ts">
	// A filter that is a word in a sentence: "Every *open* to-do from *every project*."
	// Click the word to change it. The page says what it shows, and that is the control.
	import { goto } from '$app/navigation';
	import Check from '@lucide/svelte/icons/check';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { cn } from '#lib/utils.js';

	type Option = {
		label: string;
		/** how it reads in the sentence, if not as the label */
		word?: string;
		href: string;
		active: boolean;
		count?: number;
	};
	/** `label` names the choice for screen readers and as the menu's heading */
	let { label, options }: { label: string; options: Option[] } = $props();
	const current = $derived(options.find((o) => o.active) ?? options[0]);
	const changed = $derived(current !== options[0]);
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<button
				{...props}
				type="button"
				class={cn(
					'inline cursor-pointer rounded-sm font-medium underline decoration-dotted decoration-1 underline-offset-6 transition-colors outline-none hover:text-primary hover:decoration-solid focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=open]:text-primary',
					changed
						? 'text-primary decoration-primary'
						: 'text-foreground decoration-muted-foreground/70'
				)}
				aria-label="{label}: {current.label}"
			>
				{current.word ?? current.label}
			</button>
		{/snippet}
	</DropdownMenu.Trigger><DropdownMenu.Content
		align="start"
		sideOffset={8}
		class="max-h-80 w-auto min-w-56 p-1.5"
	>
		<DropdownMenu.Label class="px-2.5 pt-1 pb-2 text-xs font-normal text-muted-foreground">
			{label}
		</DropdownMenu.Label>
		{#each options as o (o.href)}
			<DropdownMenu.Item
				class="gap-3 px-2.5 py-2"
				onSelect={() => {
					// eslint-disable-next-line svelte/no-navigation-without-resolve -- callers pass resolved paths
					void goto(o.href, { reset: false });
				}}
			>
				<span class={cn('max-w-64 truncate', o.active && 'font-medium text-primary')}>
					{o.label}
				</span>
				<span
					class="ml-auto flex items-center gap-2 pl-4 text-xs text-muted-foreground tabular-nums"
				>
					{o.count ?? ''}
					<Check class={cn('text-primary', !o.active && 'opacity-0')} />
				</span>
			</DropdownMenu.Item>
		{/each}
	</DropdownMenu.Content>
</DropdownMenu.Root>
