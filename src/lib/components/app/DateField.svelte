<script lang="ts">
	// The one date picker: a button that opens a calendar. Value is YYYY-MM-DD ('' when empty).
	import { parseDate, today, getLocalTimeZone, type DateValue } from '@internationalized/date';
	import CalendarIcon from '@lucide/svelte/icons/calendar';
	import X from '@lucide/svelte/icons/x';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Calendar } from '#lib/components/ui/calendar/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { cn } from '#lib/utils.js';

	let {
		value = $bindable(''),
		name,
		placeholder = 'Pick a date',
		label,
		id,
		clearable = true,
		size = 'default',
		class: className,
		onchange
	}: {
		value?: string;
		name?: string;
		placeholder?: string;
		label?: string;
		id?: string;
		clearable?: boolean;
		size?: 'default' | 'sm';
		class?: string;
		onchange?: (value: string) => void;
	} = $props();

	let open = $state(false);
	const parsed = $derived.by(() => {
		try {
			return value ? parseDate(value) : undefined;
		} catch {
			return undefined;
		}
	});
	const shown = $derived(
		parsed
			? parsed.toDate(getLocalTimeZone()).toLocaleDateString(undefined, {
					weekday: 'short',
					month: 'short',
					day: 'numeric',
					year: parsed.year === today(getLocalTimeZone()).year ? undefined : 'numeric'
				})
			: null
	);

	function set(v: string) {
		value = v;
		onchange?.(v);
	}
</script>

<div class={cn('relative inline-flex', className)}>
	<Popover.Root bind:open>
		<Popover.Trigger {id}>
			{#snippet child({ props })}
				<Button
					{...props}
					variant="outline"
					{size}
					aria-label={label}
					class={cn(
						'w-full justify-start font-normal',
						!shown && 'text-muted-foreground',
						clearable && shown && 'pr-8'
					)}
				>
					<CalendarIcon class="text-muted-foreground" />
					{shown ?? placeholder}
				</Button>
			{/snippet}
		</Popover.Trigger>
		<Popover.Content class="w-auto p-0" align="start">
			<Calendar
				type="single"
				value={parsed}
				onValueChange={(d: DateValue | undefined) => {
					set(d ? d.toString() : '');
					open = false;
				}}
				initialFocus
			/>
		</Popover.Content>
	</Popover.Root>
	{#if clearable && shown}
		<button
			type="button"
			class="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
			aria-label="Clear date"
			onclick={() => set('')}
		>
			<X class="size-3.5" />
		</button>
	{/if}
	{#if name}<input type="hidden" {name} {value} />{/if}
</div>
