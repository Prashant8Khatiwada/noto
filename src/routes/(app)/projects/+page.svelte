<script lang="ts">
	import { resolve } from '$app/paths';
	import Plus from '@lucide/svelte/icons/plus';
	import Layers from '@lucide/svelte/icons/layers';
	import CornerDownRight from '@lucide/svelte/icons/corner-down-right';
	import { Input } from '#lib/components/ui/input/index.js';
	import List from '#lib/components/app/List.svelte';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { terms } from '#lib/terms.js';
	import Picker from '#lib/components/app/Picker.svelte';
	import { PROJECT_TEMPLATES } from '#lib/templates.js';
	import Pin from '@lucide/svelte/icons/pin';
	import Archive from '@lucide/svelte/icons/archive';
	import { timeAgo } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
	// no activity for a week: worth a nudge ("still on?")
	const isQuiet = (d: Date) => Date.now() - d.getTime() > 7 * 864e5;
</script>

<PageHeader title={terms.projects.label} description={terms.projects.hint} />

<Form action="?/create" class="mb-10 flex flex-col gap-2 sm:flex-row">
	<Input
		name="title"
		placeholder="New project, e.g. Move to Berlin, Learn SvelteKit"
		required
		aria-label="Project name"
		value={form?.values?.title ?? ''}
		class="flex-1"
	/>
	<Picker
		name="template"
		label="Start from"
		class="sm:w-52"
		value=""
		options={[
			{ value: '', label: 'Blank project' },
			...PROJECT_TEMPLATES.map((t) => ({ value: t.id, label: t.label }))
		]}
	/>
	<SubmitButton><Plus /> Create project</SubmitButton>
</Form>
{#if form?.errors?.title}<p class="-mt-8 mb-8 text-sm text-destructive">
		{form.errors.title[0]}
	</p>{/if}

{#if data.archived || data.archivedCount}
	<div class="-mt-4 mb-4 flex items-center gap-2 text-sm">
		{#if data.archived}
			<a href={resolve('/(app)/projects')} class="text-primary hover:underline">
				← Active projects
			</a>
			<span class="text-muted-foreground">· Archived</span>
		{:else}
			<a
				href="{resolve('/(app)/projects')}?archived=1"
				class="ml-auto inline-flex items-center gap-1.5 text-muted-foreground hover:text-foreground"
			>
				<Archive class="size-3.5" /> Archived ({data.archivedCount})
			</a>
		{/if}
	</div>
{/if}

{#if data.threads.length === 0}
	<EmptyState
		icon={data.archived ? Archive : Layers}
		title={data.archived ? 'Nothing archived' : 'No projects yet'}
		description={data.archived
			? 'Archive a project from its Edit menu when you are done with it.'
			: "Anything you'll come back to over days or weeks is a good project."}
	/>
{:else}
	<List>
		{#each data.threads as t (t.id)}
			<li>
				<a
					href={resolve('/(app)/projects/[slug]', { slug: t.slug })}
					class="flex items-start gap-3 px-4 py-3 text-sm transition hover:bg-muted/30"
				>
					{#if t.pinned}
						<Pin class="mt-1 size-4 shrink-0 text-primary" aria-label="Pinned" />
					{:else}
						<Layers class="mt-1 size-4 shrink-0 text-muted-foreground" />
					{/if}
					<span class="min-w-0 flex-1">
						<span class="block text-[15px] leading-6 font-medium">{t.title}</span>
						{#if t.nextStep}
							<span class="mt-0.5 flex items-start gap-1.5 text-muted-foreground">
								<CornerDownRight class="mt-0.5 size-3.5 shrink-0 text-primary" />
								<span class="line-clamp-1">{t.nextStep}</span>
							</span>
						{/if}
						<span class="mt-1 block text-xs text-muted-foreground">
							{plural(t.openCount, 'open loop', 'open loops')} · {plural(
								t.noteCount,
								'note',
								'notes'
							)}
							·
							{#if isQuiet(t.lastActivityAt)}
								<span
									class="font-medium text-warning"
									title="No activity for over a week. Still on?"
								>
									quiet since {timeAgo(t.lastActivityAt)}
								</span>
							{:else}
								active {timeAgo(t.lastActivityAt)}
							{/if}
						</span>
					</span>
				</a>
			</li>
		{/each}
	</List>
{/if}
