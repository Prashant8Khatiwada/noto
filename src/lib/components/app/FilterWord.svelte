<script lang="ts">
	// A filter that is a word in a sentence: "Every *open* to-do from *every project*."
	// Click the word to change it. The page says what it shows, and that is the control.
	// A long list (many projects) can be searched by typing.
	import { goto } from '$app/navigation';
	import Check from '@lucide/svelte/icons/check';
	import * as Command from '#lib/components/ui/command/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { cn } from '#lib/utils.js';

	type Option = {
		label: string;
		/** how it reads in the sentence, if not as the label */
		word?: string;
		href: string;
		active: boolean;
		count?: number | string;
		/** a second line in the list */
		hint?: string;
	};
	/** `label` names the choice for screen readers and as the menu's heading */
	let {
		label,
		options,
		quiet = false
	}: {
		label: string;
		options: Option[];
		/** a choice without a usual one (which project): never coloured as "changed" */
		quiet?: boolean;
	} = $props();
	const current = $derived(options.find((o) => o.active) ?? options[0]);
	const changed = $derived(!quiet && current !== options[0]);
	const SEARCH_FROM = 10;
	let open = $state(false);

	function choose(o: Option) {
		open = false;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- callers pass resolved paths
		void goto(o.href, { reset: false });
	}
</script>

{#snippet word(props: Record<string, unknown>)}
	<button
		{...props}
		type="button"
		class={cn(
			'inline cursor-pointer rounded-sm text-left font-medium underline decoration-dotted decoration-1 underline-offset-6 transition-colors outline-none hover:text-primary hover:decoration-solid focus-visible:ring-3 focus-visible:ring-ring/50 data-[state=open]:text-primary',
			quiet && 'font-semibold',
			changed ? 'text-primary decoration-primary' : 'text-foreground decoration-muted-foreground/70'
		)}
		aria-label="{label}: {current.label}"
	>
		{current.word ?? current.label}
	</button>
{/snippet}

{#snippet row(o: Option)}
	<span class="min-w-0 flex-1">
		<span class={cn('block truncate', o.active && 'font-medium text-primary')}>{o.label}</span>
		{#if o.hint}<span class="block truncate text-xs text-muted-foreground">{o.hint}</span>{/if}
	</span>
	<span
		class="ml-auto flex shrink-0 items-center gap-2 pl-4 text-xs text-muted-foreground tabular-nums"
	>
		{o.count ?? ''}
		<Check class={cn('size-4 text-primary', !o.active && 'opacity-0')} />
	</span>
{/snippet}

{#if options.length >= SEARCH_FROM}
	<Popover.Root bind:open>
		<Popover.Trigger>
			{#snippet child({ props }: { props: Record<string, unknown> })}{@render word(props)}{/snippet}
		</Popover.Trigger><Popover.Content
			align="start"
			sideOffset={8}
			class="w-88 max-w-[calc(100vw-2rem)] p-0"
		>
			<Command.Root
				class="bg-transparent"
				filter={(_value: string, search: string, keywords?: string[]) =>
					keywords?.join(' ').toLowerCase().includes(search.trim().toLowerCase()) ? 1 : 0}
			>
				<Command.Input placeholder="Find…" aria-label="Find in {label.toLowerCase()}" />
				<Command.List class="max-h-88 p-1.5">
					<Command.Empty>Nothing by that name.</Command.Empty>
					{#each options as o (o.href)}
						<Command.Item
							value={o.href}
							keywords={[o.label]}
							class="gap-3 px-2.5 py-2 [&>svg:last-child]:hidden"
							onSelect={() => choose(o)}
						>
							{@render row(o)}
						</Command.Item>
					{/each}
				</Command.List>
			</Command.Root>
		</Popover.Content>
	</Popover.Root>
{:else}
	<DropdownMenu.Root>
		<DropdownMenu.Trigger>
			{#snippet child({ props }: { props: Record<string, unknown> })}{@render word(props)}{/snippet}
		</DropdownMenu.Trigger><DropdownMenu.Content
			align="start"
			sideOffset={8}
			class="max-h-88 w-auto max-w-88 min-w-56 p-1.5"
		>
			<DropdownMenu.Label class="px-2.5 pt-1 pb-2 text-xs font-normal text-muted-foreground">
				{label}
			</DropdownMenu.Label>
			{#each options as o (o.href)}
				<DropdownMenu.Item class="gap-3 px-2.5 py-2" onSelect={() => choose(o)}>
					{@render row(o)}
				</DropdownMenu.Item>
			{/each}
		</DropdownMenu.Content>
	</DropdownMenu.Root>
{/if}
