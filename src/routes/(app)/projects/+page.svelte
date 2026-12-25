<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import Archive from '@lucide/svelte/icons/archive';
	import CircleDashed from '@lucide/svelte/icons/circle-dashed';
	import Layers from '@lucide/svelte/icons/layers';
	import NotebookText from '@lucide/svelte/icons/notebook-text';
	import Pin from '@lucide/svelte/icons/pin';
	import Plus from '@lucide/svelte/icons/plus';
	import Search from '@lucide/svelte/icons/search';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { categoriesIn, categoryLabel, readCategory } from '#lib/categories.js';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import FilterWord from '#lib/components/app/FilterWord.svelte';
	import NewProjectDialog from '#lib/components/projects/NewProjectDialog.svelte';
	import Progress from '#lib/components/projects/Progress.svelte';
	import ProjectMenu from '#lib/components/projects/ProjectMenu.svelte';
	import { terms } from '#lib/terms.js';
	import { cn } from '#lib/utils.js';
	import { timeAgo } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let creating = $state(false);
	$effect(() => {
		if (form?.errors) creating = true;
	});

	let filter = $state('');
	const about = $derived(readCategory(page.url.searchParams.get('about')));
	const used = $derived(categoriesIn(data.threads));
	const shown = $derived(
		data.threads.filter(
			(t) =>
				(!about || t.category === about) &&
				t.title.toLowerCase().includes(filter.trim().toLowerCase())
		)
	);
	const active = $derived(data.archived ? data.archivedCount : data.threads.length);
	// no activity for a week: worth a nudge ("still on?")
	const isQuiet = (d: Date) => Date.now() - d.getTime() > 7 * 864e5;
	const projectsPath = resolve('/(app)/projects');
	const inCategory = (id: string) => {
		const parts = [data.archived && 'archived=1', id && `about=${id}`].filter(Boolean);
		return parts.length ? `${projectsPath}?${parts.join('&')}` : projectsPath;
	};
</script>

<PageHeader title={terms.projects.label}>
	{#snippet sentence()}
		Your
		<FilterWord
			label="Show"
			options={[
				{
					label: 'Active',
					word: 'active',
					href: projectsPath,
					active: !data.archived,
					count: data.archived ? undefined : active
				},
				{
					label: 'Archived',
					word: 'archived',
					href: `${projectsPath}?archived=1`,
					active: data.archived,
					count: data.archivedCount
				}
			]}
		/> projects{#if used.length || about}&#32;about
			<FilterWord
				label="About"
				options={[
					{ label: 'Everything', word: 'everything', href: inCategory(''), active: !about },
					...used.map((c) => ({
						label: c.label,
						word: c.word,
						href: inCategory(c.id),
						active: about === c.id,
						count: c.count
					}))
				]}
			/>.{:else}: anything you work on over days or weeks.{/if}
	{/snippet}
	{#snippet actions()}
		<Button onclick={() => (creating = true)}><Plus /> New project</Button>
	{/snippet}
</PageHeader>

<NewProjectDialog
	bind:open={creating}
	errors={form?.errors?.title}
	title={typeof form?.values?.title === 'string' ? form.values.title : ''}
/>

{#if data.threads.length > 4}
	<div class="relative mb-6 w-full sm:w-72">
		<Search
			class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
		/>
		<Input
			bind:value={filter}
			placeholder="Find a project"
			aria-label="Find a project"
			class="pl-8"
		/>
	</div>
{/if}

{#if data.threads.length === 0}
	{#if data.archived}
		<EmptyState
			icon={Archive}
			title="Nothing archived"
			description="Archive a project from its ⋯ menu when you're done with it. Everything in it is kept."
		/>
	{:else}
		<EmptyState
			icon={Layers}
			title="No projects yet"
			description="Anything you'll come back to over days or weeks is a good project."
		>
			<Button class="mt-4" onclick={() => (creating = true)}><Plus /> New project</Button>
		</EmptyState>
	{/if}
{:else if shown.length === 0}
	<p class="py-10 text-center text-sm text-muted-foreground">
		{filter.trim() ? `No project matches “${filter}”.` : 'No project is about that.'}
	</p>
{:else}
	<ul class="grid grid-cols-1 gap-6 lg:grid-cols-2 2xl:grid-cols-3">
		{#each shown as t (t.id)}
			{@const href = resolve('/(app)/projects/[slug]', { slug: t.slug })}
			<li
				class={cn(
					'group relative flex flex-col rounded-2xl border border-border/70 bg-card p-6 transition hover:border-primary/40 hover:shadow-sm sm:p-7',
					data.archived && 'bg-muted/30'
				)}
			>
				<div class="flex items-start gap-3">
					<div class="min-w-0 flex-1">
						<!-- the whole card is the link; the menu sits above it -->
						<a
							{href}
							class="block text-lg leading-7 font-semibold tracking-tight text-pretty after:absolute after:inset-0 after:rounded-2xl"
						>
							{t.title}
						</a>
						<p class="mt-1.5 flex items-center gap-2 text-sm text-muted-foreground">
							{#if t.pinned}<Pin class="size-3.5 text-primary" aria-label="Pinned" />{/if}
							{#if t.category}{categoryLabel(t.category)}<span aria-hidden="true">·</span>{/if}
							{#if isQuiet(t.lastActivityAt) && !data.archived}
								<span class="text-warning" title="No activity for over a week. Still on?">
									Quiet since {timeAgo(t.lastActivityAt)}
								</span>
							{:else}
								Active {timeAgo(t.lastActivityAt)}
							{/if}
						</p>
					</div>
					<ProjectMenu
						project={t}
						showOpen
						size="icon-sm"
						class="relative z-10 -mt-0.5 -mr-2 text-muted-foreground"
					/>
				</div>

				{#if t.description}
					<p class="mt-5 line-clamp-2 text-[15px] leading-7 text-muted-foreground">
						{t.description}
					</p>
				{/if}
				{#if t.nextStep}
					<div class="mt-6">
						<p class="text-xs font-medium text-primary">Next step</p>
						<p class="mt-1 line-clamp-2 text-[15px] leading-7">{t.nextStep}</p>
					</div>
				{/if}

				<div class="mt-auto pt-7">
					<Progress done={t.todoDone} total={t.todoTotal} class="mb-4" />
					<div class="flex items-center gap-6 text-sm text-muted-foreground">
						<span class="flex items-center gap-2" title="Open to-dos and questions">
							<CircleDashed class="size-4 opacity-70" />
							{t.openCount} open
						</span>
						<span class="flex items-center gap-2" title="Notes">
							<NotebookText class="size-4 opacity-70" />
							{t.noteCount}
							{t.noteCount === 1 ? 'note' : 'notes'}
						</span>
					</div>
				</div>
			</li>
		{/each}
	</ul>
{/if}
