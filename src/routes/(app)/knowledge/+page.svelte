<script lang="ts">
	import Library from '@lucide/svelte/icons/library';
	import Search from '@lucide/svelte/icons/search';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as NativeSelect from '#lib/components/ui/native-select/index.js';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import ItemRow from '#lib/components/items/ItemRow.svelte';
	import { terms } from '#lib/terms.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const submit = (e: Event & { currentTarget: HTMLElement }) =>
		e.currentTarget.closest('form')?.requestSubmit();
	const filtered = $derived(!!(data.filters.q || data.filters.project || data.filters.links));
</script>

<PageHeader title={terms.knowledge.label} description={terms.knowledge.hint} />

<form method="GET" class="flex flex-wrap items-center gap-2" data-sveltekit-keepfocus>
	<div class="relative min-w-56 flex-1">
		<Search
			class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
		/>
		<Input
			type="search"
			name="q"
			value={data.filters.q ?? ''}
			placeholder="Search your notes"
			aria-label="Search notes"
			class="pl-8"
		/>
	</div>
	<NativeSelect.Root name="project" aria-label="Filter by project" onchange={submit}>
		<NativeSelect.Option value="">All projects</NativeSelect.Option>
		{#each data.projects as p (p.id)}
			<NativeSelect.Option value={p.id} selected={data.filters.project === p.id}>
				{p.title}
			</NativeSelect.Option>
		{/each}
	</NativeSelect.Root>
	<label class="flex items-center gap-2 text-sm text-muted-foreground">
		<input
			type="checkbox"
			name="links"
			value="1"
			checked={data.filters.links}
			onchange={submit}
			class="size-4 accent-primary"
		/>
		Links only
	</label>
</form>

<ul class="mt-4 grid gap-2">
	{#each data.notes as item (item.id)}
		<ItemRow {item} today={data.today} />
	{:else}
		<li>
			<EmptyState
				icon={Library}
				title={filtered ? 'No notes match' : 'No notes yet'}
				description={filtered
					? 'Try other words, or clear the filters.'
					: 'Anything you write on Today, in a project or as a sticky note is a note. It all collects here.'}
			/>
		</li>
	{/each}
</ul>
