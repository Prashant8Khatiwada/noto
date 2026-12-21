<script lang="ts">
	import { resolve } from '$app/paths';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import CornerDownRight from '@lucide/svelte/icons/corner-down-right';
	import Check from '@lucide/svelte/icons/check';
	import Plus from '@lucide/svelte/icons/plus';
	import Scale from '@lucide/svelte/icons/scale';
	import NotebookPen from '@lucide/svelte/icons/notebook-pen';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Kbd } from '#lib/components/ui/kbd/index.js';
	import * as NativeSelect from '#lib/components/ui/native-select/index.js';
	import Form from '#lib/components/app/Form.svelte';
	import KindBadge from '#lib/components/app/KindBadge.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import DecisionFields from '#lib/components/decisions/DecisionFields.svelte';
	import { humanize } from '#lib/components/app/tones.js';
	import { ENTRY_KINDS } from '#lib/schemas/thread.js';
	import { terms } from '#lib/terms.js';
	import { cn } from '#lib/utils.js';
	import { formatDay, isOverdue, timeAgo } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let project = $derived(data.thread);

	// "To do" first: that's the most common kind of task
	const taskKinds = ['TODO', 'FOLLOW_UP', 'QUESTION'] as const;

	// Which task has its "done, with a note" box open
	let notingTask = $state<string | null>(null);
	let showDecisionForm = $state(false);

	// ⌘/Ctrl+Enter saves the note
	function submitOnModEnter(e: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) {
		if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
			e.preventDefault();
			e.currentTarget.form?.requestSubmit();
		}
	}
</script>

<svelte:head><title>{project.title} · Noto</title></svelte:head>

<a
	href={resolve('/(app)/projects')}
	class="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
>
	<ArrowLeft class="size-4" />
	{terms.projects.label}
</a>

<header class="mt-3 mb-6">
	<div class="flex flex-wrap items-center gap-3">
		<h1 class="text-2xl font-semibold tracking-tight">{project.title}</h1>
		<KindBadge value={project.kind} />
	</div>
	{#if project.description}<p class="mt-1 text-muted-foreground">{project.description}</p>{/if}
	<p class="mt-1 text-sm text-muted-foreground">Last active {timeAgo(project.lastActivityAt)}</p>
</header>

<!-- Next step: the first thing you see when you come back -->
<section class="mb-8 rounded-xl border border-primary/20 bg-accent/60 p-4">
	<h2 class="flex items-center gap-1.5 text-sm font-semibold text-accent-foreground">
		<CornerDownRight class="size-4" /> Next step
	</h2>
	<p class="text-xs text-muted-foreground">
		The one thing to do next time you open this project. It shows on Today.
	</p>
	<Form action="?/setNextStep" success="Next step saved" class="mt-2 flex gap-2">
		<Input
			name="nextStep"
			value={project.nextStep ?? ''}
			placeholder="e.g. Email the landlord about the move-in date"
			aria-label="Next step"
			class="h-9 flex-1 bg-background"
		/>
		<SubmitButton size="lg" variant="outline">Save</SubmitButton>
	</Form>
</section>

<div class="grid gap-8 lg:grid-cols-3">
	<!-- Notes -->
	<section class="lg:col-span-2">
		<h2 class="mb-1 text-sm font-semibold">{terms.notes.label}</h2>
		<p class="mb-3 text-xs text-muted-foreground">
			Write down what you learn, notice or find, so future you can pick up from here.
		</p>
		<Form action="?/addEntry" reset success="Note added" class="rounded-xl border bg-card p-3">
			<textarea
				name="body"
				rows="3"
				required
				placeholder="What did you learn, notice or find?"
				aria-label="Note"
				class="block w-full resize-y bg-transparent p-1 text-sm outline-none placeholder:text-muted-foreground"
				onkeydown={submitOnModEnter}></textarea>
			<div class="mt-2 flex flex-wrap items-center justify-between gap-2 border-t pt-2">
				<div class="flex flex-wrap gap-1" role="radiogroup" aria-label="Note kind">
					{#each ENTRY_KINDS as k, i (k)}
						<label class="cursor-pointer">
							<input
								type="radio"
								name="kind"
								value={k}
								defaultChecked={i === 0}
								class="peer sr-only"
							/>
							<span
								class="block rounded-md px-2 py-1 text-xs text-muted-foreground peer-checked:bg-primary peer-checked:text-primary-foreground peer-focus-visible:ring-2 peer-focus-visible:ring-ring hover:bg-muted"
							>
								{humanize(k)}
							</span>
						</label>
					{/each}
				</div>
				<div class="flex items-center gap-2">
					<span class="hidden text-xs text-muted-foreground sm:inline">
						<Kbd>⌘</Kbd>
						<Kbd>Enter</Kbd>
					</span>
					<SubmitButton size="sm">Add note</SubmitButton>
				</div>
			</div>
			{#if form?.entryError}<p class="mt-1 text-sm text-destructive">{form.entryError}</p>{/if}
		</Form>

		<ol class="mt-4 grid gap-3">
			{#each project.entries as e (e.id)}
				<li class="rounded-xl border bg-card p-4">
					<div class="mb-2 flex items-center gap-2 text-xs text-muted-foreground">
						<KindBadge value={e.kind} />
						<time datetime={e.createdAt.toISOString()} title={e.createdAt.toLocaleString()}>
							{timeAgo(e.createdAt)}
						</time>
					</div>
					<p class="text-sm leading-relaxed whitespace-pre-wrap">{e.body}</p>
				</li>
			{:else}
				<li class="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
					<NotebookPen class="mx-auto mb-2 size-5" />
					No notes yet. Your first one could be what you're about to do.
				</li>
			{/each}
		</ol>
	</section>

	<aside class="grid content-start gap-8">
		<!-- Tasks -->
		<section>
			<h2 class="mb-3 text-sm font-semibold">{terms.tasks.label}</h2>
			<Form
				action="?/addLoop"
				reset
				success="Task added"
				class="mb-3 grid gap-2 rounded-xl border bg-card p-3"
			>
				<Input name="title" required placeholder="Something to do or find out" aria-label="Task" />
				<div class="flex gap-2">
					<NativeSelect.Root name="kind" aria-label="Task kind" class="flex-1">
						{#each taskKinds as k (k)}<NativeSelect.Option value={k}>
								{humanize(k)}
							</NativeSelect.Option>{/each}
					</NativeSelect.Root>
					<SubmitButton variant="outline"><Plus /> Add</SubmitButton>
				</div>
				{#if form?.loopError}<p class="text-sm text-destructive">{form.loopError}</p>{/if}
			</Form>

			<ul class="grid gap-2">
				{#each project.openLoops as l (l.id)}
					<li class="rounded-xl border bg-card p-3 text-sm">
						<div class="flex items-start gap-2.5">
							<Form action="?/resolveLoop" success="Task done">
								<input type="hidden" name="id" value={l.id} />
								<button
									class="group mt-0.5 grid size-4.5 place-items-center rounded-full border border-input bg-background transition hover:border-success hover:bg-success/10"
									title="Mark as done"
									aria-label="Mark as done"
								>
									<Check class="size-3 text-success opacity-0 group-hover:opacity-100" />
								</button>
							</Form>
							<div class="min-w-0 flex-1">
								<p>{l.title}</p>
								<div class="mt-1 flex items-center gap-2">
									<KindBadge value={l.kind} />
									<button
										type="button"
										class="text-xs text-muted-foreground hover:text-foreground"
										onclick={() => (notingTask = notingTask === l.id ? null : l.id)}
									>
										{notingTask === l.id ? 'Cancel' : 'Done, with a note'}
									</button>
								</div>
							</div>
						</div>
						{#if notingTask === l.id}
							<Form action="?/resolveLoop" success="Task done" class="mt-2 flex gap-1.5">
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
					<li class="text-sm text-muted-foreground">Nothing to do here yet.</li>
				{/each}
			</ul>
		</section>

		<!-- Decisions -->
		<section>
			<div class="mb-3 flex items-baseline justify-between">
				<h2 class="text-sm font-semibold">{terms.decisions.label}</h2>
				<a
					href="{resolve('/(app)/decisions')}?status=ALL&thread={project.id}"
					class="text-xs text-muted-foreground hover:text-foreground"
				>
					View all
				</a>
			</div>
			<ul class="grid gap-2">
				{#each data.decisions as d (d.id)}
					<li class="rounded-xl border bg-card p-3 text-sm">
						<a
							href={resolve('/(app)/decisions/[id]', { id: d.id })}
							class="font-medium hover:underline"
						>
							{d.title}
						</a>
						<p class="mt-0.5 text-muted-foreground">{d.decision}</p>
						<p class="mt-1 text-xs text-muted-foreground">
							{d.decidedAt.toLocaleDateString()}
							{#if d.revisitAt}
								·
								<span class={cn(isOverdue(d.revisitAt) && 'font-medium text-destructive')}>
									revisit {formatDay(d.revisitAt)}
								</span>
							{/if}
						</p>
					</li>
				{:else}
					<li class="text-sm text-muted-foreground">
						No decisions yet. Record one when you choose between options.
					</li>
				{/each}
			</ul>

			{#if showDecisionForm || form?.decisionErrors}
				<Form
					action="?/recordDecision"
					reset
					success="Decision recorded"
					class="mt-3 grid gap-3 rounded-xl border bg-card p-3"
				>
					<DecisionFields values={form?.decisionValues} errors={form?.decisionErrors} compact />
					<div class="flex gap-2">
						<SubmitButton size="sm">Save decision</SubmitButton>
						<Button variant="ghost" size="sm" onclick={() => (showDecisionForm = false)}>
							Cancel
						</Button>
					</div>
				</Form>
			{:else}
				<Button variant="outline" class="mt-3 w-full" onclick={() => (showDecisionForm = true)}>
					<Scale /> Record a decision
				</Button>
			{/if}
		</section>
	</aside>
</div>
