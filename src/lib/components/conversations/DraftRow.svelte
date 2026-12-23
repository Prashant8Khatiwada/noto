<script lang="ts">
	// One suggested line: keep it or not, and change it before saving.
	import Pencil from '@lucide/svelte/icons/pencil';
	import DateField from '#lib/components/app/DateField.svelte';
	import Field from '#lib/components/app/Field.svelte';
	import Picker from '#lib/components/app/Picker.svelte';
	import Markdown from '#lib/components/items/Markdown.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import type { DraftLine } from '#lib/conversations.js';
	import { cn } from '#lib/utils.js';
	import { longDayLabel } from '#lib/utils/day.js';

	let { line = $bindable() }: { line: DraftLine & { keep: boolean } } = $props();
	let editing = $state(false);

	const types = [
		{ value: 'TODO', label: 'To-do' },
		{ value: 'LOOP', label: 'Question' },
		{ value: 'NOTE', label: 'Note' }
	];
</script>

<li class="flex items-start gap-3 px-4 py-3">
	<Checkbox bind:checked={line.keep} class="mt-1" aria-label="Keep: {line.text.slice(0, 80)}" />
	{#if editing}
		<div class="grid min-w-0 flex-1 gap-3">
			<Textarea bind:value={line.text} rows={2} maxlength={20000} aria-label="Text" />
			<div class="flex flex-wrap gap-2">
				<Picker
					bind:value={() => line.type, (v) => (line.type = v)}
					options={types}
					size="sm"
					label="Type"
					class="w-32"
				/>
				{#if line.type !== 'NOTE'}
					<DateField bind:value={line.day} size="sm" label="Day" placeholder="Someday" />
				{/if}
			</div>
			{#if line.type === 'TODO'}
				<Field label="Steps" hint="one per line">
					<Textarea
						bind:value={() => line.steps.join('\n'), (v) => (line.steps = v.split('\n'))}
						rows={2}
					/>
				</Field>
			{/if}
			<Button
				variant="outline"
				size="sm"
				class="justify-self-start"
				onclick={() => (editing = false)}
			>
				Done
			</Button>
		</div>
	{:else}
		<div class={cn('min-w-0 flex-1', !line.keep && 'opacity-50')}>
			<Markdown text={line.text} class="text-[15px] leading-6" plainTags />
			{#if line.steps.length}
				<ul class="mt-1 list-disc pl-5 text-sm text-muted-foreground">
					{#each line.steps as s, i (i)}<li>{s}</li>{/each}
				</ul>
			{/if}
			{#if line.day}
				<p class="mt-1 text-xs text-muted-foreground">{longDayLabel(line.day)}</p>
			{/if}
		</div>
		<Button
			variant="ghost"
			size="icon-sm"
			class="text-muted-foreground"
			aria-label="Edit: {line.text.slice(0, 80)}"
			onclick={() => (editing = true)}
		>
			<Pencil />
		</Button>
	{/if}
</li>
