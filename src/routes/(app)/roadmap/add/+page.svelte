<script lang="ts">
	// The last step from a published roadmap to one's own: its name, where it goes, and
	// whether what was ticked in this browser comes along.
	import { onMount, untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import Field from '#lib/components/app/Field.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import Picker from '#lib/components/app/Picker.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import RoadMap from '#lib/components/roadmap/RoadMap.svelte';
	import { storedTicks } from '#lib/components/share/ticks.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { readerKeys, tickable } from '#lib/published.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let title = $state(untrack(() => data.page.title));
	let threadId = $state('');
	// a project has one roadmap, so only those without
	const free = $derived(data.projects.filter((p) => !p.roadmap));
	let ticked = $state<string[]>([]);
	let keep = $state(true);
	onMount(() => (ticked = storedTicks(data.slug)));

	const keys = $derived(readerKeys(data.page));
	const has = $derived(new Set(keep ? ticked : []));
	const found = $derived(keys.flatMap(tickable).filter((k) => ticked.includes(k)).length);
	const stops = $derived(
		data.page.stops.map((s, place) => ({
			id: keys[place].key,
			body: s.title,
			label: s.phase,
			icon: s.icon,
			day: null,
			done: tickable(keys[place]).every((k) => has.has(k)),
			steps: keys[place].ticks.map((id) => ({ id, done: has.has(id) })),
			place,
			closed: null
		}))
	);
</script>

<PageHeader
	title="Add it to your roadmaps"
	description="A roadmap by {data.page
		.author}. Your copy is yours: change it, plan it and tick it off."
/>
<div class="grid items-start gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1fr)_25rem]">
	<RoadMap {stops} goal={title.trim() || data.page.title} today={data.today} />
	<div class="max-xl:order-first">
		{#if data.copy}
			<p class="mb-4 text-sm leading-6 text-muted-foreground">
				You added this one before.
				<a
					href={resolve('/(app)/roadmap/[id]', { id: data.copy })}
					class="text-foreground underline decoration-dotted underline-offset-4 hover:text-primary"
				>
					Open that copy
				</a>, or add another.
			</p>
		{/if}
		<Form action="" class="grid gap-6 rounded-2xl border bg-card p-6">
			<input type="hidden" name="ticked" value={JSON.stringify([...has])} />
			<Field label="Name">
				<Input name="title" bind:value={title} maxlength={120} autocomplete="off" />
			</Field>
			{#if free.length}
				<div class="grid gap-1.5">
					<span class="text-sm font-medium">Where</span>
					<Picker
						name="threadId"
						label="Where"
						bind:value={threadId}
						options={[
							{ value: '', label: 'A new project' },
							...free.map((p) => ({ value: p.id, label: `In ${p.title}` }))
						]}
					/>
				</div>
			{:else}
				<input type="hidden" name="threadId" value="" />
			{/if}
			{#if found}
				<label class="flex items-center gap-3 text-[15px]">
					<Checkbox bind:checked={keep} />
					Keep the {found}
					{found === 1 ? 'thing' : 'things'} I ticked
				</label>
			{/if}
			{#if form?.addError}
				<p class="text-sm text-destructive" role="alert">{form.addError}</p>
			{/if}
			<div class="flex items-center gap-2">
				<SubmitButton>Add to my roadmaps</SubmitButton>
				<Button variant="outline" href={resolve('/r/[slug]', { slug: data.slug })}>Cancel</Button>
			</div>
		</Form>
	</div>
</div>
