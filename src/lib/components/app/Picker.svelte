<script lang="ts">
	// The one dropdown for choosing a value. Posts as a normal form field when given a name.
	import * as Select from '#lib/components/ui/select/index.js';
	import { cn } from '#lib/utils.js';

	type Option = { value: string; label: string };
	let {
		value = $bindable(''),
		options,
		name,
		placeholder = 'Choose…',
		label,
		id,
		size = 'default',
		class: className,
		onchange
	}: {
		value?: string;
		options: Option[];
		name?: string;
		placeholder?: string;
		/** accessible name when there is no visible <label for> */
		label?: string;
		id?: string;
		size?: 'default' | 'sm';
		class?: string;
		onchange?: (value: string) => void;
	} = $props();

	// bits-ui treats '' as "nothing chosen", so an option with value '' gets a stand-in
	const NONE = '__none__';
	const toInner = (v: string) => (v === '' ? NONE : v);
	const fromInner = (v: string) => (v === NONE ? '' : v);
	const selected = $derived(options.find((o) => o.value === value));
</script>

<Select.Root
	type="single"
	value={toInner(value)}
	onValueChange={(v: string) => {
		value = fromInner(v);
		onchange?.(value);
	}}
>
	<Select.Trigger {id} {size} aria-label={label} class={cn('w-full', className)}>
		<span class={cn('truncate', !selected && 'text-muted-foreground')}>
			{selected?.label ?? placeholder}
		</span>
	</Select.Trigger>
	<Select.Content>
		{#each options as o (o.value)}
			<Select.Item value={toInner(o.value)} label={o.label}>{o.label}</Select.Item>
		{/each}
	</Select.Content>
</Select.Root>
{#if name}<input type="hidden" {name} {value} />{/if}
