<script lang="ts">
	import Choice from '#lib/components/app/Choice.svelte';
	import ComboField from '#lib/components/app/ComboField.svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import Search from '@lucide/svelte/icons/search';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import Field from '#lib/components/app/Field.svelte';
	import Picker from '#lib/components/app/Picker.svelte';
	import DateField from '#lib/components/app/DateField.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import FilterWord from '#lib/components/app/FilterWord.svelte';
	import Tabs from '#lib/components/app/Tabs.svelte';
	import Message from '#lib/components/app/Message.svelte';

	const variants = ['default', 'outline', 'secondary', 'ghost', 'destructive', 'link'] as const;
	const sizes = ['xs', 'sm', 'default', 'lg'] as const;
	let typed = $state('');
	let pick = $state('');
	let day = $state('');
	let on = $state(true);
</script>

<PageHeader title="UI kit" description="Every shared control, for spotting mismatches." />

<div class="grid gap-10">
	<Section title="Buttons">
		<div class="grid gap-3">
			{#each sizes as size (size)}
				<div class="flex flex-wrap items-center gap-2">
					<span class="w-16 text-xs text-muted-foreground">{size}</span>
					{#each variants as variant (variant)}
						<Button {variant} {size}><Plus /> {variant}</Button>
					{/each}
				</div>
			{/each}
			<div class="flex items-center gap-2">
				<span class="w-16 text-xs text-muted-foreground">icons</span>
				<Button size="icon-xs" variant="ghost" aria-label="x"><Trash2 /></Button>
				<Button size="icon-sm" variant="ghost" aria-label="x"><Trash2 /></Button>
				<Button size="icon" variant="outline" aria-label="x"><Trash2 /></Button>
				<Button size="icon-lg" aria-label="x"><Plus /></Button>
				<Button disabled>Disabled</Button>
			</div>
		</div>
	</Section>

	<Section title="Fields, side by side (all 36px)">
		<div class="flex flex-wrap items-center gap-2">
			<Button variant="outline">Button</Button>
			<Input placeholder="Input" class="w-48" />
			<Picker
				class="w-48"
				bind:value={pick}
				placeholder="Picker"
				options={[
					{ value: 'a', label: 'First option' },
					{ value: 'b', label: 'Second option' }
				]}
			/>
			<DateField bind:value={day} class="w-48" />
			<ComboField
				class="w-48"
				bind:value={typed}
				placeholder="ComboField"
				suggestions={['First', 'Second']}
			/>
			<Choice
				name="kit"
				value="x"
				checked={on}
				onchoose={() => (on = true)}
				mark
				class="h-9 text-sm"
			>
				Choice
			</Choice>
		</div>
	</Section>

	<Section title="A form">
		<div class="grid max-w-md gap-4">
			<Field label="Name"><Input placeholder="Example: Move to Lisbon" /></Field>
			<Field label="Search" hint="optional">
				<div class="relative">
					<Search
						class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
					/>
					<Input class="pl-9" placeholder="Search" />
				</div>
			</Field>
			<Field label="With an error" errors={['This field is required.']}>
				<Input aria-invalid="true" />
			</Field>
			<Field label="Notes"><Textarea rows={3} placeholder="Write something" /></Field>
			<label class="flex items-center gap-2 text-sm">
				<Checkbox bind:checked={on} /> A checkbox
			</label>
			<div class="flex gap-2"><Button>Save</Button><Button variant="outline">Cancel</Button></div>
		</div>
	</Section>

	<Section title="Filters">
		<FilterWord
			label="Example"
			options={[
				{ label: 'Open', href: '?f=open', active: true, count: 4 },
				{ label: 'Done', href: '?f=done', active: false, count: 1 }
			]}
		/>
	</Section>

	<Section title="Tabs (views of one thing)">
		<Tabs
			label="Example views"
			tabs={[
				{ label: 'Timeline', href: '?v=timeline', active: true },
				{ label: 'Open loops', href: '?v=loops', active: false, count: 4 }
			]}
		/>
	</Section>

	<Section title="Messages">
		<div class="grid gap-4 sm:grid-cols-2">
			{#each ['empty', 'none', 'lost', 'broken'] as const as kind (kind)}
				<Message {kind} title="{kind}: one line" description="One short line of help." />
			{/each}
			<Message size="sm" title="Nothing open." />
		</div>
	</Section>
</div>
