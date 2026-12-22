<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import ArrowDownUp from '@lucide/svelte/icons/arrow-down-up';
	import CornerDownRight from '@lucide/svelte/icons/corner-down-right';
	import Scale from '@lucide/svelte/icons/scale';
	import PenLine from '@lucide/svelte/icons/pen-line';
	import Pencil from '@lucide/svelte/icons/pencil';
	import Share2 from '@lucide/svelte/icons/share-2';
	import { toast } from 'svelte-sonner';
	import ShareDialog from '#lib/components/share/ShareDialog.svelte';
	import Comments from '#lib/components/share/Comments.svelte';
	import Pin from '@lucide/svelte/icons/pin';
	import PinOff from '@lucide/svelte/icons/pin-off';
	import Archive from '@lucide/svelte/icons/archive';
	import ArchiveRestore from '@lucide/svelte/icons/archive-restore';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import ConfirmAction from '#lib/components/app/ConfirmAction.svelte';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import List from '#lib/components/app/List.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import CaptureBar from '#lib/components/items/CaptureBar.svelte';
	import DecisionDialog from '#lib/components/items/DecisionDialog.svelte';
	import ItemRow from '#lib/components/items/ItemRow.svelte';
	import Timeline from '#lib/components/items/Timeline.svelte';
	import ProjectAiTools from '#lib/components/ai/ProjectAiTools.svelte';
	import { terms } from '#lib/terms.js';
	import { cn } from '#lib/utils.js';
	import { formatDay, isOverdue, timeAgo } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const project = $derived(data.thread);

	let editing = $state(false);
	let deciding = $state(false);
	let sharing = $state(false);
	$effect(() => {
		if (form && 'invited' in form) toast.success(`Shared with ${form.invited}`);
	});
	// a rename moves to the new address, which reuses this component: start closed
	afterNavigate(() => (editing = false));
	const editErrors = $derived(form && 'errors' in form ? form.errors : null);
	$effect(() => {
		if (editErrors) editing = true;
		else if (form && ('saved' in form || 'archived' in form)) editing = false;
	});

	// next step: edited in place, Save shows once it changes
	// resets to the saved value whenever it changes on the server
	let nextStep = $derived(project.nextStep ?? '');
	const nextStepChanged = $derived(nextStep.trim() !== (project.nextStep ?? ''));

	const empty = $derived(
		data.timeline.days.every((d) => d.entries.every((e) => e.kind === 'started'))
	);
	const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
	const projectPath = $derived(resolve('/(app)/projects/[slug]', { slug: project.slug }));
</script>

<PageHeader title={project.title} description={project.description ?? undefined}>
	{#snippet meta()}
		<span>Active {timeAgo(project.lastActivityAt)}</span>
		<span aria-hidden="true">·</span>
		<span>{plural(data.open.length, 'open loop')}</span>
		<span aria-hidden="true">·</span>
		<span>{plural(data.decisions.length, 'decision')}</span>
	{/snippet}
	{#snippet actions()}
		{#if project.status !== 'ARCHIVED'}
			<!-- the toast shows after the page has updated, so it reads the new state -->
			<Form action="?/pin" success={project.pinned ? 'Pinned to the sidebar' : 'Unpinned'}>
				<input type="hidden" name="pinned" value={project.pinned ? '' : '1'} />
				<Button
					type="submit"
					variant="ghost"
					size="icon"
					aria-pressed={project.pinned}
					aria-label={project.pinned ? 'Unpin project' : 'Pin to the sidebar'}
					title={project.pinned ? 'Unpin' : 'Pin to the sidebar'}
					class={project.pinned ? 'text-primary' : 'text-muted-foreground'}
				>
					{#if project.pinned}<PinOff />{:else}<Pin />{/if}
				</Button>
			</Form>
		{/if}
		<Button variant="ghost" onclick={() => (sharing = true)}>
			<Share2 /> Share
			{#if data.sharing.link || data.sharing.members.length}
				<span class="size-1.5 rounded-full bg-success" aria-label="(shared)"></span>
			{/if}
		</Button>
		<Button variant="ghost" onclick={() => (editing = true)}><Pencil /> Edit</Button>
		<Button variant="outline" onclick={() => (deciding = true)}>
			<Scale /> Record a decision
		</Button>
	{/snippet}
</PageHeader>

{#if project.status === 'ARCHIVED'}
	<div
		class="mb-8 flex flex-wrap items-center gap-3 rounded-xl border border-dashed bg-muted/40 px-4 py-3 text-sm"
		role="status"
	>
		<Archive class="size-4 text-muted-foreground" />
		<span class="flex-1 text-muted-foreground">
			This project is archived. It's hidden from your lists, but everything in it is kept.
		</span>
		<Form action="?/archive" success="Project restored">
			<SubmitButton size="sm" variant="outline"><ArchiveRestore /> Restore</SubmitButton>
		</Form>
	</div>
{/if}

<!-- Next step: the first thing you see when you come back -->
<Form
	action="?/setNextStep"
	success="Next step saved"
	class="mb-10 flex items-center gap-3 rounded-xl border border-primary/25 bg-primary/5 py-2 pr-2 pl-4 focus-within:border-primary/50"
>
	<CornerDownRight class="size-4 shrink-0 text-primary" aria-hidden="true" />
	<label for="next-step" class="shrink-0 text-sm font-semibold text-primary">Next step</label>
	<input
		id="next-step"
		name="nextStep"
		bind:value={nextStep}
		maxlength={300}
		autocomplete="off"
		placeholder="What will you do next time?"
		class="h-9 min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-muted-foreground"
	/>
	{#if nextStepChanged}
		<SubmitButton size="sm">Save</SubmitButton>
	{/if}
</Form>

<div
	class="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem] 2xl:grid-cols-[minmax(0,1fr)_20rem_20rem]"
>
	<Section title="Timeline">
		{#snippet action()}
			<Button
				variant="ghost"
				size="sm"
				class="text-muted-foreground"
				href={data.order === 'asc' ? projectPath : `${projectPath}?order=asc`}
			>
				<ArrowDownUp />
				{data.order === 'asc' ? 'Oldest first' : 'Newest first'}
			</Button>
		{/snippet}

		<CaptureBar
			projects={data.projects}
			today={data.today}
			defaultProject={{ id: project.id, title: project.title, slug: project.slug }}
			class="mb-8"
		/>

		{#if empty}
			<div class="mb-6">
				<EmptyState
					icon={PenLine}
					title="Nothing here yet"
					description="Write your first line above: what you're about to do, or what you just found out."
				/>
			</div>
		{/if}
		<Timeline days={data.timeline.days} today={data.today} />
		{#if data.timeline.truncated}
			<p class="mt-4 text-center text-xs text-muted-foreground">
				Showing the latest 300 lines. Search older ones in {terms.knowledge.label}.
			</p>
		{/if}
	</Section>

	<!-- one side column on large screens, two on very wide ones -->
	<aside class="grid content-start gap-10 2xl:col-span-2 2xl:grid-cols-2">
		<Section title={terms.loops.label} count={data.open.length} class="content-start">
			{#if data.open.length}
				<List>
					{#each data.open as item (item.id)}
						<ItemRow {item} today={data.today} showProject={false} />
					{/each}
				</List>
			{:else}
				<EmptyState size="sm" title="Nothing open." />
			{/if}
		</Section>

		<div class="grid content-start gap-10">
			{#if data.aiEnabled}<ProjectAiTools threadId={project.id} />{/if}
			<Section title={terms.decisions.label} count={data.decisions.length}>
				{#snippet action()}
					{#if data.decisions.length}
						<Button
							variant="ghost"
							size="sm"
							class="text-muted-foreground"
							href="{resolve('/(app)/decisions')}?status=ALL&thread={project.id}"
						>
							View all
						</Button>
					{/if}
				{/snippet}
				{#if data.decisions.length}
					<List>
						{#each data.decisions as d (d.id)}
							<li class="px-4 py-3 text-sm">
								<a
									href={resolve('/(app)/decisions/[id]', { id: d.id })}
									class="font-medium hover:underline"
								>
									{d.title}
								</a>
								<p class="mt-0.5 text-xs text-muted-foreground">
									{d.decidedAt.toLocaleDateString()}
									{#if d.revisitAt}
										·
										<span class={cn(isOverdue(d.revisitAt) && 'font-medium text-destructive')}>
											revisit {formatDay(d.revisitAt)}
										</span>
									{/if}
								</p>
							</li>
						{/each}
					</List>
				{:else}
					<EmptyState size="sm" title="No decisions yet." />
				{/if}
			</Section>
			<!-- comments matter once other people are in the project -->
			{#if data.sharing.members.length || data.comments.length}
				<Comments
					comments={data.comments}
					meId={data.user.id}
					canComment
					canModerate
					error={form && 'commentError' in form ? form.commentError : undefined}
				/>
			{/if}
		</div>
	</aside>
</div>

<DecisionDialog bind:open={deciding} threadId={project.id} />

<ShareDialog
	bind:open={sharing}
	link={data.sharing.link}
	members={data.sharing.members}
	error={form && 'shareError' in form ? form.shareError : undefined}
/>

<Dialog.Root bind:open={editing}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title>Edit project</Dialog.Title>
		</Dialog.Header>
		<Form id="edit-project" action="?/edit" success="Saved" class="grid gap-4">
			<label class="grid gap-1.5 text-sm font-medium">
				Name
				<Input name="title" required maxlength={120} value={project.title} />
				{#if editErrors?.title}
					<span class="text-sm font-normal text-destructive">{editErrors.title[0]}</span>
				{/if}
			</label>
			<label class="grid gap-1.5 text-sm font-medium">
				<span>Description <span class="font-normal text-muted-foreground">optional</span></span>
				<Textarea
					name="description"
					maxlength={500}
					rows={3}
					value={project.description ?? ''}
					placeholder="What is this project about?"
				/>
			</label>
		</Form>
		<Dialog.Footer>
			<div class="flex flex-wrap gap-1 sm:mr-auto">
				{#if project.status !== 'ARCHIVED'}
					<Form action="?/archive" success="Project archived">
						<input type="hidden" name="archived" value="1" />
						<Button type="submit" variant="ghost" class="text-muted-foreground">
							<Archive /> Archive
						</Button>
					</Form>
				{/if}
				<ConfirmAction
					action="?/delete"
					label="Delete project"
					question="Delete this project?"
					description="Its notes, to-dos and decisions are kept, just no longer in a project."
					confirmLabel="Delete"
				/>
			</div>
			<Button variant="outline" onclick={() => (editing = false)}>Cancel</Button>
			<Button type="submit" form="edit-project">Save</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
