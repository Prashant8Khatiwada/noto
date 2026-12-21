<script lang="ts">
	import { resolve } from '$app/paths';
	import Check from '@lucide/svelte/icons/check';
	import Plus from '@lucide/svelte/icons/plus';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as NativeSelect from '#lib/components/ui/native-select/index.js';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import KindBadge from '#lib/components/app/KindBadge.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { humanize } from '#lib/components/app/tones.js';
	import { LOOP_STATUSES } from '#lib/schemas/open-loop.js';
	import { terms } from '#lib/terms.js';
	import { cn } from '#lib/utils.js';
	import { timeAgo, isOverdue } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const statuses = [...LOOP_STATUSES, 'ALL'] as const;
	// "To do" first: that's the most common kind of task
	const taskKinds = ['TODO', 'FOLLOW_UP', 'QUESTION'] as const;
	const kindFilters = ['ALL', ...taskKinds] as const;

	// Which task has its "done, with a note" box open
	let notingTask = $state<string | null>(null);
</script>

<PageHeader title={terms.tasks.label} description={terms.tasks.hint} />

<Form action="?/create" reset success="Task added" class="rounded-xl border bg-card p-3">
	<div class="flex flex-wrap gap-2">
		<Input
			name="title"
			placeholder="What needs doing? e.g. Renew passport"
			required
			aria-label="Task"
			class="h-9 min-w-56 flex-1"
		/>
		<NativeSelect.Root name="kind" aria-label="Kind" class="h-9">
			{#each taskKinds as k (k)}<NativeSelect.Option value={k}>
					{humanize(k)}
				</NativeSelect.Option>{/each}
		</NativeSelect.Root>
		<NativeSelect.Root name="threadId" aria-label="Project" class="h-9 max-w-48">
			<NativeSelect.Option value="">No project</NativeSelect.Option>
			{#each data.threads as t (t.id)}<NativeSelect.Option value={t.id}>
					{t.title}
				</NativeSelect.Option>{/each}
		</NativeSelect.Root>
		<Input
			type="date"
			name="dueAt"
			aria-label="Due date"
			title="Due date (optional)"
			class="h-9 w-auto"
		/>
		<SubmitButton size="lg"><Plus /> Add task</SubmitButton>
	</div>
	{#if form?.createError}<p class="mt-2 text-sm text-destructive">{form.createError}</p>{/if}
</Form>

<div class="mt-6 flex flex-wrap items-center justify-between gap-3">
	<nav class="flex rounded-lg bg-muted p-1 text-sm" aria-label="Status">
		{#each statuses as s (s)}
			{@const active = data.filters.status === s}
			<a
				href="{resolve('/(app)/tasks')}?status={s}&kind={data.filters.kind}"
				aria-current={active ? 'page' : undefined}
				class={cn(
					'flex items-center gap-1.5 rounded-md px-3 py-1 font-medium capitalize transition',
					active
						? 'bg-background text-foreground shadow-sm'
						: 'text-muted-foreground hover:text-foreground'
				)}
			>
				{humanize(s)}
				{#if s !== 'ALL'}<span class="text-xs text-muted-foreground tabular-nums">
						{data.counts[s]}
					</span>{/if}
			</a>
		{/each}
	</nav>
	<nav class="flex flex-wrap gap-1" aria-label="Kind">
		{#each kindFilters as k (k)}
			{@const active = data.filters.kind === k}
			<a
				href="{resolve('/(app)/tasks')}?status={data.filters.status}&kind={k}"
				aria-current={active ? 'page' : undefined}
				class={cn(
					'rounded-full px-2.5 py-1 text-xs font-medium transition',
					active ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'
				)}
			>
				{humanize(k)}
			</a>
		{/each}
	</nav>
</div>

<ul class="mt-4 grid gap-2">
	{#each data.loops as l (l.id)}
		{@const open = l.status === 'OPEN'}
		{@const overdue = open && isOverdue(l.dueAt)}
		<li
			class={cn(
				'rounded-xl border bg-card p-3 text-sm',
				overdue && 'border-destructive/30 bg-destructive/5',
				!open && 'opacity-70'
			)}
		>
			<div class="flex items-start gap-3">
				{#if open}
					<Form action="?/resolve" success="Task done">
						<input type="hidden" name="id" value={l.id} />
						<button
							class="group mt-0.5 grid size-4.5 place-items-center rounded-full border border-input bg-background transition hover:border-success hover:bg-success/10"
							title="Mark as done"
							aria-label="Mark as done"
						>
							<Check class="size-3 text-success opacity-0 group-hover:opacity-100" />
						</button>
					</Form>
				{:else}
					<span
						class="mt-0.5 grid size-4.5 place-items-center rounded-full bg-muted text-muted-foreground"
					>
						<Check class="size-3" />
					</span>
				{/if}

				<div class="min-w-0 flex-1">
					<p class={cn(l.status === 'RESOLVED' && 'line-through')}>{l.title}</p>
					<p class="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
						<KindBadge value={l.kind} />
						{#if !open}<KindBadge value={l.status} />{/if}
						{#if l.thread}
							<a
								href={resolve('/(app)/projects/[slug]', { slug: l.thread.slug })}
								class="hover:text-foreground hover:underline"
							>
								{l.thread.title}
							</a>
						{/if}
						{#if l.dueAt}<span class={cn(overdue && 'font-medium text-destructive')}>
								· due {timeAgo(l.dueAt)}
							</span>{/if}
						<span>· added {timeAgo(l.createdAt)}</span>
					</p>
					{#if l.resolution}
						<p class="mt-2 rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
							Outcome: {l.resolution}
						</p>
					{/if}
				</div>

				<div class="flex shrink-0 items-center gap-1">
					{#if open}
						<Button
							variant="ghost"
							size="sm"
							onclick={() => (notingTask = notingTask === l.id ? null : l.id)}
						>
							{notingTask === l.id ? 'Cancel' : 'Done, with a note'}
						</Button>
						<Form action="?/drop" success="Task dropped">
							<input type="hidden" name="id" value={l.id} />
							<SubmitButton variant="ghost" size="sm" title="Drop: no longer needed">
								Drop
							</SubmitButton>
						</Form>
					{:else}
						<Form action="?/reopen" success="Task reopened">
							<input type="hidden" name="id" value={l.id} />
							<SubmitButton variant="ghost" size="sm"><Undo2 /> Reopen</SubmitButton>
						</Form>
					{/if}
				</div>
			</div>

			{#if open && notingTask === l.id}
				<Form action="?/resolve" success="Task done" class="mt-2 ml-7.5 flex gap-1.5">
					<input type="hidden" name="id" value={l.id} />
					<Input
						name="resolution"
						placeholder="What was the outcome?"
						aria-label="Outcome"
						class="h-7 text-xs"
					/>
					<SubmitButton size="sm" variant="outline">Done</SubmitButton>
				</Form>
			{/if}
		</li>
	{:else}
		<li>
			<EmptyState
				icon={ListChecks}
				title="No tasks here"
				description="Add one above, or change the filters. Tasks with a due date also show up on Today."
			/>
		</li>
	{/each}
</ul>
