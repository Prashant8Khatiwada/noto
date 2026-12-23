<script lang="ts">
	// Narrowing a list: "Status  Active ⌄". Quiet until it's used; the first option
	// is the usual one, and anything else shows in colour.
	import { goto } from '$app/navigation';
	import Check from '@lucide/svelte/icons/check';
	import ChevronDown from '@lucide/svelte/icons/chevron-down';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { cn } from '#lib/utils.js';

	type Option = { label: string; href: string; active: boolean; count?: number };
	let { label, options }: { label: string; options: Option[] } = $props();
	const current = $derived(options.find((o) => o.active) ?? options[0]);
	const changed = $derived(current !== options[0]);
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			<Button
				{...props}
				variant="ghost"
				class="max-w-72 gap-2 font-normal"
				aria-label="{label}: {current.label}"
			>
				<span class="text-muted-foreground">{label}</span>
				<span class={cn('truncate font-medium', changed && 'text-primary')}>{current.label}</span>
				<ChevronDown class="text-muted-foreground" />
			</Button>
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content align="start" class="max-h-80 min-w-52 overflow-y-auto">
		{#each options as o (o.href)}
			<DropdownMenu.Item
				class="gap-3 py-2"
				onSelect={() => {
					// eslint-disable-next-line svelte/no-navigation-without-resolve -- callers pass resolved paths
					void goto(o.href, { reset: false });
				}}
			>
				<Check class={cn('text-primary', !o.active && 'opacity-0')} />
				<span class="max-w-60 truncate">{o.label}</span>
				{#if o.count !== undefined}
					<span class="ml-auto text-xs text-muted-foreground tabular-nums">{o.count}</span>
				{/if}
			</DropdownMenu.Item>
		{/each}
	</DropdownMenu.Content>
</DropdownMenu.Root>
