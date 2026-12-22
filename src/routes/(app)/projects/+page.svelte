<script lang="ts">
	import { resolve } from '$app/paths';
	import Archive from '@lucide/svelte/icons/archive';
	import CircleDashed from '@lucide/svelte/icons/circle-dashed';
	import CornerDownRight from '@lucide/svelte/icons/corner-down-right';
	import Layers from '@lucide/svelte/icons/layers';
	import NotebookText from '@lucide/svelte/icons/notebook-text';
	import Pin from '@lucide/svelte/icons/pin';
	import Plus from '@lucide/svelte/icons/plus';
	import Search from '@lucide/svelte/icons/search';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import Segmented from '#lib/components/app/Segmented.svelte';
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
	const shown = $derived(
		data.threads.filter((t) => t.title.toLowerCase().includes(filter.trim().toLowerCase()))
	);
	const active = $derived(data.archived ? data.archivedCount : data.threads.length);
	// no activity for a week: worth a nudge ("still on?")
	const isQuiet = (d: Date) => Date.now() - d.getTime() > 7 * 864e5;
	const projectsPath = resolve('/(app)/projects');
</script>

<PageHeader title={terms.projects.label} description={terms.projects.hint}>
	{#snippet actions()}
		<Button onclick={() => (creating = true)}><Plus /> New project</Button>
	{/snippet}
</PageHeader>

<NewProjectDialog
	bind:open={creating}
	errors={form?.errors?.title}
	title={typeof form?.values?.title === 'string' ? form.values.title : ''}
/>

<div class="mb-5 flex flex-wrap items-center gap-3">
	<Segmented
		label="Show"
		options={[
			{
				label: 'Active',
				href: projectsPath,
				active: !data.archived,
				count: data.archived ? undefined : active
			},
			{
				label: 'Archived',
				href: `${projectsPath}?archived=1`,
				active: data.archived,
				count: data.archivedCount
			}
		]}
	/>
	{#if data.threads.length > 4}
		<div class="relative ml-auto w-full sm:w-64">
			<Search
				class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
			/>
			<Input
				bind:value={filter}
				placeholder="Filter projects"
				aria-label="Filter projects"
				class="pl-8"
			/>
		</div>
	{/if}
</div>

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
	<p class="py-10 text-center text-sm text-muted-foreground">No project matches “{filter}”.</p>
{:else}
	<ul class="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
		{#each shown as t (t.id)}
			{@const href = resolve('/(app)/projects/[slug]', { slug: t.slug })}
			<li
				class={cn(
					'group relative flex flex-col rounded-xl border bg-card p-4 transition hover:border-primary/40 hover:shadow-sm',
					data.archived && 'bg-muted/30'
				)}
			>
				<div class="flex items-start gap-2">
					<span
						class={cn(
							'mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg',
							t.pinned ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'
						)}
					>
						{#if t.pinned}<Pin class="size-4" aria-label="Pinned" />{:else}<Layers
								class="size-4"
							/>{/if}
					</span>
					<div class="min-w-0 flex-1">
						<!-- the whole card is the link; the menu sits above it -->
						<a
							{href}
							class="block leading-snug font-semibold after:absolute after:inset-0 after:rounded-xl"
						>
							{t.title}
						</a>
						<p class="mt-0.5 text-xs text-muted-foreground">
							{#if isQuiet(t.lastActivityAt) && !data.archived}
								<span
									class="font-medium text-warning"
									title="No activity for over a week. Still on?"
								>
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
						class="relative z-10 -mt-1 -mr-1 text-muted-foreground"
					/>
				</div>

				{#if t.description}
					<p class="mt-3 line-clamp-2 text-sm text-muted-foreground">{t.description}</p>
				{/if}
				{#if t.nextStep}
					<p class="mt-3 flex items-start gap-1.5 rounded-lg bg-primary/5 px-2.5 py-1.5 text-sm">
						<CornerDownRight class="mt-0.5 size-3.5 shrink-0 text-primary" />
						<span class="line-clamp-2">{t.nextStep}</span>
					</p>
				{/if}

				<div class="mt-auto pt-4">
					<Progress done={t.todoDone} total={t.todoTotal} class="mb-3" />
					<div class="flex items-center gap-4 text-xs text-muted-foreground">
						<span class="flex items-center gap-1" title="Open to-dos and questions">
							<CircleDashed class="size-3.5" />
							{t.openCount} open
						</span>
						<span class="flex items-center gap-1" title="Notes">
							<NotebookText class="size-3.5" />
							{t.noteCount}
							{t.noteCount === 1 ? 'note' : 'notes'}
						</span>
					</div>
				</div>
			</li>
		{/each}
	</ul>
{/if}
