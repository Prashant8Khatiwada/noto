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
	const r = $derived(data.results);
	const total = $derived(
		r ? r.notes.length + r.loops.length + r.decisions.length + r.projects.length : 0
	);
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
			placeholder="Search everything you've written"
			aria-label="Search"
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
				title={filtered ? 'No notes match' : 'No notes yet'}
				description={filtered
					? 'Try other words, or clear the filters.'
					: 'Anything you write on Today, in a project or as a sticky note collects here.'}
			/>
		{/if}
	</div>
{/if}
