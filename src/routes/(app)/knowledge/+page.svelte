<script lang="ts">
	import Library from '@lucide/svelte/icons/library';
	import Search from '@lucide/svelte/icons/search';
	import Scale from '@lucide/svelte/icons/scale';
	import Layers from '@lucide/svelte/icons/layers';
	import { resolve } from '$app/paths';
	import Highlight from '#lib/components/app/Highlight.svelte';
	import List from '#lib/components/app/List.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import { Input } from '#lib/components/ui/input/index.js';
	import { tick } from 'svelte';
	import Picker from '#lib/components/app/Picker.svelte';
	import Bookmark from '@lucide/svelte/icons/bookmark';
	import X from '@lucide/svelte/icons/x';
	import { enhance } from '$app/forms';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import Field from '#lib/components/app/Field.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { cn } from '#lib/utils.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import ItemRow from '#lib/components/items/ItemRow.svelte';
	import { terms } from '#lib/terms.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let formEl = $state<HTMLFormElement>();
	const filtered = $derived(
		!!(data.filters.q || data.filters.project || data.filters.links || data.filters.tag)
	);
	// the current filters as a query string, for "Save search" and to spot a saved one
	const query = $derived(
		[
			data.filters.q && `q=${encodeURIComponent(data.filters.q)}`,
			data.filters.project && `project=${data.filters.project}`,
			data.filters.tag && `tag=${data.filters.tag}`,
			data.filters.links && 'links=1'
		]
			.filter(Boolean)
			.join('&')
	);
	const knowledge = resolve('/(app)/knowledge');
	const isSaved = $derived(data.saved.some((s) => s.query === query));
	let saving = $state(false);
	$effect(() => {
		if (form && 'searchSaved' in form) saving = false;
	});
	const r = $derived(data.results);
	const total = $derived(
		r ? r.notes.length + r.loops.length + r.decisions.length + r.projects.length : 0
	);
</script>

<PageHeader title={terms.knowledge.label} description={terms.knowledge.hint} />

<form
	method="GET"
	bind:this={formEl}
	class="flex flex-wrap items-center gap-2"
	data-sveltekit-keepfocus
>
	<div class="relative min-w-56 flex-1">
		<Search
			class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
		/>
		<Input
			type="search"
			name="q"
			value={data.filters.q ?? ''}
			placeholder="Search everything you've written"
			aria-label="Search"
			class="pl-8"
		/>
	</div>
	<Picker
		name="project"
		label="Filter by project"
		class="w-56"
		value={data.filters.project ?? ''}
		options={[
			{ value: '', label: 'All projects' },
			...data.projects.map((p) => ({ value: p.id, label: p.title }))
		]}
		onchange={() => tick().then(() => formEl?.requestSubmit())}
	/>
	{#if data.filters.tag}<input type="hidden" name="tag" value={data.filters.tag} />{/if}
	<label class="flex items-center gap-2 text-sm text-muted-foreground">
		<Checkbox
			name="links"
			value="1"
			checked={data.filters.links}
			onCheckedChange={() => tick().then(() => formEl?.requestSubmit())}
		/>
		Links only
	</label>
	{#if filtered && !isSaved}
		<Popover.Root bind:open={saving}>
			<Popover.Trigger>
				{#snippet child({ props })}
					<Button {...props} type="button" variant="ghost"><Bookmark /> Save search</Button>
				{/snippet}
			</Popover.Trigger>
			<Popover.Content align="end" class="w-72">
				<Form action={`?${query}&/saveSearch`} success="Search saved" class="grid gap-3">
					<input type="hidden" name="query" value={query} />
					<Field label="Name">
						<Input
							name="name"
							required
							maxlength={60}
							value={data.filters.tag ? `+${data.filters.tag}` : (data.filters.q ?? '')}
						/>
					</Field>
					{#if form && 'savedError' in form}
						<p class="text-sm text-destructive" role="alert">{form.savedError}</p>
					{/if}
					<SubmitButton size="sm">Save</SubmitButton>
				</Form>
			</Popover.Content>
		</Popover.Root>
	{/if}
</form>

<!-- eslint-disable svelte/no-navigation-without-resolve -- Knowledge with filters, resolved above -->
{#if data.saved.length || data.tags.length || data.filters.tag}
	<div class="mt-4 grid gap-2.5 text-sm">
		{#if data.saved.length}
			<div class="flex flex-wrap items-center gap-1.5">
				<span class="mr-1 w-14 shrink-0 text-xs text-muted-foreground">Saved</span>
				{#each data.saved as s (s.id)}
					<span
						class={cn(
							'group inline-flex h-7 items-center rounded-full border bg-card text-xs',
							s.query === query && 'border-primary/40 bg-primary/5 text-primary'
						)}
					>
						<a href="{knowledge}?{s.query}" class="flex items-center gap-1.5 pr-1 pl-2.5">
							<Bookmark class="size-3" />
							{s.name}
						</a>
						<form method="POST" action={`?${query}&/deleteSearch`} use:enhance class="contents">
							<input type="hidden" name="id" value={s.id} />
							<button
								class="mr-1 grid size-5 place-items-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
								aria-label="Remove saved search {s.name}"
							>
								<X class="size-3" />
							</button>
						</form>
					</span>
				{/each}
			</div>
		{/if}
		{#if data.tags.length || data.filters.tag}
			<div class="flex flex-wrap items-center gap-1.5">
				<span class="mr-1 w-14 shrink-0 text-xs text-muted-foreground">Tags</span>
				{#each data.tags as t (t.tag)}
					{@const active = data.filters.tag === t.tag}
					<a
						href={active ? knowledge : `${knowledge}?tag=${t.tag}`}
						aria-current={active ? 'true' : undefined}
						class={cn(
							'inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-xs font-medium transition',
							active
								? 'bg-primary text-primary-foreground'
								: 'bg-primary/10 text-primary hover:bg-primary/15'
						)}
					>
						+{t.tag}
						<span class={active ? 'opacity-80' : 'text-primary/60'}>{t.count}</span>
						{#if active}<X class="size-3" />{/if}
					</a>
				{/each}
			</div>
		{/if}
	</div>
{/if}
<!-- eslint-enable svelte/no-navigation-without-resolve -->

{#if r}
	<p class="mt-4 text-sm text-muted-foreground" aria-live="polite">
		{total === 0 ? 'Nothing matches' : `${total} ${total === 1 ? 'result' : 'results'}`} for “{data
			.filters.q}”
	</p>
	{#if total === 0}
		<div class="mt-4">
			<EmptyState
				icon={Search}
				title="Nothing found"
				description="Try fewer or different words. Search looks through notes, replies, to-dos, questions, decisions and projects."
			/>
		</div>
	{/if}
	<div class="mt-6 grid gap-10">
		{#if r.projects.length}
			<Section title={terms.projects.label} count={r.projects.length}>
				<List>
					{#each r.projects as p (p.id)}
						<li>
							<a
								href={resolve('/(app)/projects/[slug]', { slug: p.slug })}
								class="flex items-start gap-3 px-4 py-3 text-sm transition hover:bg-muted/30"
							>
								<Layers class="mt-0.5 size-4 shrink-0 text-muted-foreground" />
								<span class="min-w-0">
									<span class="font-medium">
										<Highlight text={p.title} q={data.filters.q ?? ''} />
									</span>
									{#if p.description}
										<span class="block text-muted-foreground">
											<Highlight text={p.description} q={data.filters.q ?? ''} />
										</span>
									{/if}
									{#if p.nextStep}
										<span class="block text-xs text-primary">
											Next: <Highlight text={p.nextStep} q={data.filters.q ?? ''} />
										</span>
									{/if}
								</span>
							</a>
						</li>
					{/each}
				</List>
			</Section>
		{/if}
		{#if r.loops.length}
			<Section title="To-dos and questions" count={r.loops.length}>
				<List>
					{#each r.loops as item (item.id)}<ItemRow {item} today={data.today} />{/each}
				</List>
			</Section>
		{/if}
		{#if r.decisions.length}
			<Section title={terms.decisions.label} count={r.decisions.length}>
				<List>
					{#each r.decisions as d (d.id)}
						<li>
							<a
								href={resolve('/(app)/decisions/[id]', { id: d.id })}
								class="flex items-start gap-3 px-4 py-3 text-sm transition hover:bg-muted/30"
							>
								<Scale class="mt-0.5 size-4 shrink-0 text-success" />
								<span class="min-w-0 flex-1">
									<span class="flex flex-wrap items-center gap-2">
										<span class="font-medium">
											<Highlight text={d.title} q={data.filters.q ?? ''} />
										</span>
										{#if d.status !== 'ACTIVE'}<span class="text-xs text-muted-foreground">
												{d.status === 'SUPERSEDED' ? 'Superseded' : 'Reversed'}
											</span>{/if}
									</span>
									{#if d.decision !== d.title}
										<span class="block">
											<Highlight text={d.decision} q={data.filters.q ?? ''} />
										</span>
									{/if}
									<span class="line-clamp-2 block text-muted-foreground">
										Why: <Highlight text={d.reasoning} q={data.filters.q ?? ''} />
									</span>
									<span class="mt-1 block text-xs text-muted-foreground">
										{d.decidedAt.toLocaleDateString()}
										{#if d.thread}· {d.thread.title}{/if}
									</span>
								</span>
							</a>
						</li>
					{/each}
				</List>
			</Section>
		{/if}
		{#if r.notes.length}
			<Section title="Notes" count={r.notes.length}>
				<List>
					{#each r.notes as item (item.id)}<ItemRow {item} today={data.today} />{/each}
				</List>
			</Section>
		{/if}
	</div>
{:else}
	<div class="mt-6">
		{#if data.notes.length}
			<List>
				{#each data.notes as item (item.id)}<ItemRow {item} today={data.today} />{/each}
			</List>
		{:else}
			<EmptyState
				icon={Library}
				title={data.filters.tag
					? `Nothing tagged +${data.filters.tag}`
					: filtered
						? 'No notes match'
						: 'No notes yet'}
				description={data.filters.tag
					? 'Add +' + data.filters.tag + ' anywhere in a line to tag it.'
					: filtered
						? 'Try other words, or clear the filters.'
						: 'Anything you write on Today, in a project or as a sticky note collects here.'}
			/>
		{/if}
	</div>
{/if}
