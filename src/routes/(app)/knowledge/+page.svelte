<script lang="ts">
	import Library from '@lucide/svelte/icons/library';
	import Search from '@lucide/svelte/icons/search';
	import Scale from '@lucide/svelte/icons/scale';
	import Layers from '@lucide/svelte/icons/layers';
	import { resolve } from '$app/paths';
	import Highlight from '#lib/components/app/Highlight.svelte';
	import KindBadge from '#lib/components/app/KindBadge.svelte';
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

{#snippet heading(title: string, n: number)}
	<h2 class="mb-2 text-sm font-semibold">
		{title} <span class="font-normal text-muted-foreground">{n}</span>
	</h2>
{/snippet}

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
	<div class="mt-4 grid gap-8">
		{#if r.projects.length}
			<section>
				{@render heading(terms.projects.label, r.projects.length)}
				<ul class="grid gap-2 sm:grid-cols-2">
					{#each r.projects as p (p.id)}
						<li>
							<a
								href={resolve('/(app)/projects/[slug]', { slug: p.slug })}
								class="flex h-full items-start gap-3 rounded-xl border bg-card p-3 text-sm transition hover:shadow-md"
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
				</ul>
			</section>
		{/if}
		{#if r.loops.length}
			<section>
				{@render heading('To-dos and questions', r.loops.length)}
				<ul class="grid gap-2">
					{#each r.loops as item (item.id)}<ItemRow {item} today={data.today} />{/each}
				</ul>
			</section>
		{/if}
		{#if r.decisions.length}
			<section>
				{@render heading(terms.decisions.label, r.decisions.length)}
				<ul class="grid gap-2">
					{#each r.decisions as d (d.id)}
						<li>
							<a
								href={resolve('/(app)/decisions/[id]', { id: d.id })}
								class="flex items-start gap-3 rounded-xl border bg-card p-3 text-sm transition hover:shadow-md"
							>
								<Scale class="mt-0.5 size-4 shrink-0 text-success" />
								<span class="min-w-0 flex-1">
									<span class="flex flex-wrap items-center gap-2">
										<span class="font-medium">
											<Highlight text={d.title} q={data.filters.q ?? ''} />
										</span>
										{#if d.status !== 'ACTIVE'}<KindBadge value={d.status} />{/if}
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
				</ul>
			</section>
		{/if}
		{#if r.notes.length}
			<section>
				{@render heading('Notes', r.notes.length)}
				<ul class="grid gap-2">
					{#each r.notes as item (item.id)}<ItemRow {item} today={data.today} />{/each}
				</ul>
			</section>
		{/if}
	</div>
{:else}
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
{/if}
