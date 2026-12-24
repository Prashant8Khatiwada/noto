<script lang="ts">
	import Library from '@lucide/svelte/icons/library';
	import Search from '@lucide/svelte/icons/search';
	import Scale from '@lucide/svelte/icons/scale';
	import Milestone from '@lucide/svelte/icons/milestone';
	import Layers from '@lucide/svelte/icons/layers';
	import { resolve } from '$app/paths';
	import Highlight from '#lib/components/app/Highlight.svelte';
	import List from '#lib/components/app/List.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import { Input } from '#lib/components/ui/input/index.js';
	import FilterWord from '#lib/components/app/FilterWord.svelte';
	import Bookmark from '@lucide/svelte/icons/bookmark';
	import X from '@lucide/svelte/icons/x';
	import { enhance } from '$app/forms';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import Field from '#lib/components/app/Field.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { cn } from '#lib/utils.js';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Plus from '@lucide/svelte/icons/plus';
	import NoteDialog from '#lib/components/items/NoteDialog.svelte';
	import ItemRow from '#lib/components/items/ItemRow.svelte';
	import { terms } from '#lib/terms.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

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
	/** This page with one filter changed (undefined removes it). */
	function hrefWith(change: Record<string, string | undefined>) {
		// eslint-disable-next-line svelte/prefer-svelte-reactivity -- a local copy, not state
		const params = new URLSearchParams(query);
		for (const [k, v] of Object.entries(change)) {
			if (v === undefined) params.delete(k);
			else params.set(k, v);
		}
		const qs = params.toString();
		return qs ? `${knowledge}?${qs}` : knowledge;
	}
	const browseTitle = $derived(
		data.filters.tag
			? `Tagged +${data.filters.tag}`
			: data.filters.links
				? 'Notes with links'
				: data.filters.project
					? 'Notes in this project'
					: 'Recent notes'
	);
	const isSaved = $derived(data.saved.some((s) => s.query === query));
	let saving = $state(false);
	let adding = $state(false);
	$effect(() => {
		if (form && 'searchSaved' in form) saving = false;
	});
	const r = $derived(data.results);
	const total = $derived(
		r
			? r.pages.length + r.notes.length + r.loops.length + r.decisions.length + r.projects.length
			: 0
	);
</script>

<PageHeader title={terms.knowledge.label}>
	{#snippet sentence()}
		Every
		<FilterWord
			label="Show"
			options={[
				{
					label: 'Notes',
					word: data.filters.q ? 'line' : 'note',
					href: hrefWith({ links: undefined }),
					active: !data.filters.links
				},
				{
					label: 'Notes with links',
					word: 'note with a link',
					href: hrefWith({ links: '1' }),
					active: !!data.filters.links
				}
			]}
		/> from
		<FilterWord
			label="Project"
			options={[{ id: '', title: 'Every project' }, ...data.projects].map((p) => ({
				label: p.title,
				word: p.id ? undefined : 'every project',
				active: (data.filters.project ?? '') === p.id,
				href: hrefWith({ project: p.id || undefined })
			}))}
		/>{#if data.filters.tag}, tagged
			<span class="font-medium text-primary">+{data.filters.tag}</span>{/if}.
	{/snippet}
	{#snippet actions()}
		<Button variant="outline" href={resolve('/(app)/knowledge/ask')} title={terms.ask.hint}>
			<Sparkles /> Ask
		</Button>
		<Button onclick={() => (adding = true)}><Plus /> New note</Button>
	{/snippet}
</PageHeader>
<NoteDialog
	bind:open={adding}
	chooseProject
	threadId={data.filters.project}
	tag={data.filters.tag}
	tags={data.tags.map((t) => t.tag)}
/>

<!-- eslint-disable svelte/no-navigation-without-resolve -- Knowledge with filters, resolved above -->
<form method="GET" class="grid gap-3" data-sveltekit-keepfocus>
	<div class="relative">
		<Search
			class="pointer-events-none absolute top-1/2 left-3.5 size-4.5 -translate-y-1/2 text-muted-foreground"
		/>
		<Input
			type="search"
			name="q"
			value={data.filters.q ?? ''}
			placeholder="Search everything you've written"
			aria-label="Search"
			class="h-11 rounded-xl bg-card pr-24 pl-10 text-[15px] shadow-xs [&::-webkit-search-cancel-button]:hidden"
		/>
		<div class="absolute top-1/2 right-2 flex -translate-y-1/2 items-center gap-1">
			{#if data.filters.q}
				<a
					href={hrefWith({ q: undefined })}
					class="grid size-7 place-items-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
					aria-label="Clear search"
				>
					<X class="size-4" />
				</a>
			{/if}
			<kbd
				class="hidden h-6 items-center rounded border bg-muted px-1.5 font-mono text-[11px] text-muted-foreground sm:inline-flex"
			>
				↵
			</kbd>
		</div>
	</div>
	{#if data.filters.tag}<input type="hidden" name="tag" value={data.filters.tag} />{/if}
	{#if data.filters.links}<input type="hidden" name="links" value="1" />{/if}
	{#if data.filters.project}<input type="hidden" name="project" value={data.filters.project} />{/if}

	<div class="flex flex-wrap items-center gap-2 empty:hidden">
		{#if filtered}
			<div class="-ml-2 flex items-center gap-1">
				<a href={knowledge} class="px-2 text-sm text-muted-foreground hover:text-foreground">
					Clear all
				</a>
				{#if !isSaved}
					<Popover.Root bind:open={saving}>
						<Popover.Trigger>
							{#snippet child({ props })}
								<Button {...props} type="button" variant="outline" size="sm">
									<Bookmark /> Save search
								</Button>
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
			</div>
		{/if}
	</div>
</form>

{#if data.saved.length || data.tags.length || data.filters.tag}
	<div class="mt-4 grid gap-4 text-sm">
		{#if data.saved.length}
			<div class="flex flex-wrap items-center gap-x-5 gap-y-2">
				<span class="w-full text-muted-foreground sm:w-14">Saved</span>
				{#each data.saved as s (s.id)}
					<span class="group inline-flex items-center gap-1">
						<a
							href="{knowledge}?{s.query}"
							class={cn(
								'inline-flex items-center gap-1.5 py-1 hover:text-primary',
								s.query === query && 'font-medium text-primary'
							)}
						>
							<Bookmark class="size-3.5 text-muted-foreground" />
							{s.name}
						</a>
						<form method="POST" action={`?${query}&/deleteSearch`} use:enhance class="contents">
							<input type="hidden" name="id" value={s.id} />
							<button
								class="grid size-6 place-items-center rounded text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100 hover:text-foreground focus-visible:opacity-100 pointer-coarse:opacity-100"
								aria-label="Remove saved search {s.name}"
							>
								<X class="size-3.5" />
							</button>
						</form>
					</span>
				{/each}
			</div>
		{/if}
		{#if data.tags.length || data.filters.tag}
			<div class="flex flex-wrap items-center gap-x-5 gap-y-2">
				<span class="w-full text-muted-foreground sm:w-14">Tags</span>
				{#each data.tags as t (t.tag)}
					{@const active = data.filters.tag === t.tag}
					<a
						href={active ? hrefWith({ tag: undefined }) : hrefWith({ tag: t.tag })}
						aria-current={active ? 'true' : undefined}
						class={cn(
							'inline-flex items-center gap-1.5 py-1 hover:text-primary',
							active && 'font-medium text-primary'
						)}
					>
						+{t.tag}
						<span class="text-xs font-normal text-muted-foreground tabular-nums">{t.count}</span>
						{#if active}<X class="size-3.5" />{/if}
					</a>
				{/each}
			</div>
		{/if}
	</div>
{/if}
<!-- eslint-enable svelte/no-navigation-without-resolve -->

{#if r}
	<p class="mt-8 text-sm text-muted-foreground" aria-live="polite">
		{total === 0 ? 'Nothing matches' : `${total} ${total === 1 ? 'result' : 'results'}`} for
		<span class="font-medium text-foreground">“{data.filters.q}”</span>.
		<a
			href="{resolve('/(app)/knowledge/ask')}?q={encodeURIComponent(data.filters.q ?? '')}"
			class="text-primary underline decoration-primary/30 underline-offset-2 hover:decoration-primary"
		>
			Ask it as a question
		</a>
	</p>
	{#if total === 0}
		<div class="mt-4">
			<EmptyState
				icon={Search}
				title="Nothing found"
				description="Try fewer or different words. Search looks through notes, replies, to-dos, questions, decisions, projects and what’s written on your roadmaps."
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
		{#if r.pages.length}
			<Section title="On your roadmaps" count={r.pages.length}>
				<List>
					{#each r.pages as p (p.id)}
						<li>
							<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved, with the stop -->
							<a
								href="{resolve('/(app)/roadmap/[id]', { id: p.roadmap.id })}?stop={p.id}"
								class="flex items-start gap-3 px-4 py-3 text-sm transition hover:bg-muted/30"
							>
								<Milestone class="mt-0.5 size-4 shrink-0 text-muted-foreground" />
								<span class="min-w-0">
									<span class="font-medium">
										<Highlight text={p.title} q={data.filters.q ?? ''} />
									</span>
									{#if p.line}
										<span class="block text-muted-foreground">
											<Highlight text={p.line} q={data.filters.q ?? ''} />
										</span>
									{/if}
									<span class="mt-1 block text-xs text-muted-foreground">
										{p.roadmap.thread.title}
									</span>
								</span>
							</a>
							<!-- eslint-enable svelte/no-navigation-without-resolve -->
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
	<div class="mt-8">
		{#if data.notes.length}
			<Section title={browseTitle} count={data.notes.length}>
				<List>
					{#each data.notes as item (item.id)}<ItemRow {item} today={data.today} />{/each}
				</List>
			</Section>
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
