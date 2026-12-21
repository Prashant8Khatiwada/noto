<script lang="ts">
	import { resolve } from '$app/paths';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import CornerDownRight from '@lucide/svelte/icons/corner-down-right';
	import Check from '@lucide/svelte/icons/check';
	import Plus from '@lucide/svelte/icons/plus';
	import Scale from '@lucide/svelte/icons/scale';
	import Inbox from '@lucide/svelte/icons/inbox';
	import Badge from '#lib/components/ui/Badge.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import SubmitButton from '#lib/components/ui/SubmitButton.svelte';
	import DecisionFields from '#lib/components/decisions/DecisionFields.svelte';
	import { humanize } from '#lib/components/ui/tones.js';
	import { ENTRY_KINDS } from '#lib/schemas/thread.js';
	import { LOOP_KINDS } from '#lib/schemas/open-loop.js';
	import { formatDay, isOverdue, timeAgo } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let thread = $derived(data.thread);

	// Which loop has its "resolve with a note" box open
	let notingLoop = $state<string | null>(null);
	let showDecisionForm = $state(false);

	// ⌘/Ctrl+Enter submits the capture box
	function submitOnModEnter(e: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) {
		if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
			e.preventDefault();
			e.currentTarget.form?.requestSubmit();
		}
	}
</script>

<a
	href={resolve('/(app)/threads')}
	class="inline-flex items-center gap-1 text-sm text-zinc-500 hover:text-zinc-900"
>
	<ArrowLeft class="size-4" /> Threads
</a>

<header class="mt-3 mb-6">
	<div class="flex flex-wrap items-center gap-3">
		<h1 class="text-2xl font-semibold tracking-tight">{thread.title}</h1>
		<Badge value={thread.kind} />
	</div>
	{#if thread.description}<p class="mt-1 text-zinc-600">{thread.description}</p>{/if}
	<p class="mt-1 text-sm text-zinc-500">Last active {timeAgo(thread.lastActivityAt)}</p>
</header>

<!-- Next step: the first thing you see when you come back -->
<section class="card mb-8 border-brand-100 bg-brand-50/60 p-4">
	<h2 class="flex items-center gap-1.5 text-sm font-semibold text-brand-700">
		<CornerDownRight class="size-4" /> Next step
	</h2>
	<Form action="?/setNextStep" success="Next step saved" class="mt-2 flex gap-2">
		<input
			name="nextStep"
			value={thread.nextStep ?? ''}
			placeholder="What should you do next time you open this?"
			aria-label="Next step"
			class="input flex-1"
		/>
		<SubmitButton variant="secondary">Save</SubmitButton>
	</Form>
</section>

<div class="grid gap-8 lg:grid-cols-3">
	<!-- Capture + entries -->
	<section class="lg:col-span-2">
		<h2 class="section-title mb-3">Capture</h2>
		<Form action="?/addEntry" reset success="Entry added" class="card p-3">
			<textarea
				name="body"
				rows="3"
				required
				placeholder="What did you learn, notice or decide?"
				aria-label="Entry"
				class="block w-full resize-y border-0 p-1 text-sm focus:ring-0 focus:outline-none"
				onkeydown={submitOnModEnter}></textarea>
			<div
				class="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-2"
			>
				<div class="flex flex-wrap gap-1" role="radiogroup" aria-label="Entry kind">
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
								class="block rounded-md px-2 py-1 text-xs text-zinc-500 peer-checked:bg-zinc-900 peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-brand-500 hover:bg-zinc-100"
							>
								{humanize(k)}
							</span>
						</label>
					{/each}
				</div>
				<div class="flex items-center gap-2">
					<span class="hidden text-xs text-zinc-400 sm:inline">⌘/Ctrl + Enter</span>
					<SubmitButton size="sm">Add entry</SubmitButton>
				</div>
			</div>
			{#if form?.entryError}<p class="mt-1 text-sm text-red-600">{form.entryError}</p>{/if}
		</Form>

		<ol class="mt-6 space-y-3">
			{#each thread.entries as e (e.id)}
				<li class="card p-4">
					<div class="mb-2 flex items-center gap-2 text-xs text-zinc-400">
						<Badge value={e.kind} />
						<time datetime={e.createdAt.toISOString()} title={e.createdAt.toLocaleString()}>
							{timeAgo(e.createdAt)}
						</time>
					</div>
					<p class="text-sm leading-relaxed whitespace-pre-wrap text-zinc-800">{e.body}</p>
				</li>
			{:else}
				<li
					class="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500"
				>
					<Inbox class="mx-auto mb-2 size-5 text-zinc-400" />
					No entries yet. Capture what you're doing as you go.
				</li>
			{/each}
		</ol>
	</section>

	<aside class="space-y-8">
		<!-- Open loops -->
		<section>
			<h2 class="section-title mb-3">Open loops</h2>
			<Form action="?/addLoop" reset success="Loop added" class="card mb-3 space-y-2 p-3">
				<input
					name="title"
					required
					placeholder="Unanswered question or follow-up"
					aria-label="Loop title"
					class="input"
				/>
				<div class="flex gap-2">
					<select name="kind" class="input" aria-label="Loop kind">
						{#each LOOP_KINDS as k (k)}<option value={k}>{humanize(k)}</option>{/each}
					</select>
					<SubmitButton variant="secondary" aria-label="Add loop">
						<Plus class="size-4" /> Add
					</SubmitButton>
				</div>
				{#if form?.loopError}<p class="text-sm text-red-600">{form.loopError}</p>{/if}
			</Form>

			<ul class="space-y-2">
				{#each thread.openLoops as l (l.id)}
					<li class="card p-3 text-sm">
						<div class="flex items-start gap-2.5">
							<Form action="?/resolveLoop" success="Loop resolved">
								<input type="hidden" name="id" value={l.id} />
								<button
									class="group mt-0.5 grid size-4.5 place-items-center rounded-full border border-zinc-300 bg-white transition hover:border-emerald-500 hover:bg-emerald-50"
									title="Mark resolved"
									aria-label="Mark resolved"
								>
									<Check class="size-3 text-emerald-600 opacity-0 group-hover:opacity-100" />
								</button>
							</Form>
							<div class="min-w-0 flex-1">
								<p class="text-zinc-800">{l.title}</p>
								<div class="mt-1 flex items-center gap-2">
									<Badge value={l.kind} />
									<button
										type="button"
										class="text-xs text-zinc-400 hover:text-zinc-700"
										onclick={() => (notingLoop = notingLoop === l.id ? null : l.id)}
									>
										{notingLoop === l.id ? 'Cancel' : 'Resolve with a note'}
									</button>
								</div>
							</div>
						</div>
						{#if notingLoop === l.id}
							<Form action="?/resolveLoop" success="Loop resolved" class="mt-2 flex gap-1.5">
								<input type="hidden" name="id" value={l.id} />
								<input
									name="resolution"
									placeholder="How was it resolved?"
									aria-label="Resolution"
									class="input input-sm flex-1"
								/>
								<SubmitButton size="sm" variant="secondary">Resolve</SubmitButton>
							</Form>
						{/if}
					</li>
				{:else}
					<li class="text-sm text-zinc-500">Nothing open.</li>
				{/each}
			</ul>
		</section>

		<!-- Decisions -->
		<section>
			<div class="mb-3 flex items-baseline justify-between">
				<h2 class="section-title">Decisions</h2>
				<a
					href="{resolve('/(app)/decisions')}?status=ALL&thread={thread.id}"
					class="text-xs text-zinc-500 hover:text-zinc-900"
				>
					View all
				</a>
			</div>
			<ul class="space-y-2">
				{#each data.decisions as d (d.id)}
					<li class="card p-3 text-sm">
						<a
							href={resolve('/(app)/decisions/[id]', { id: d.id })}
							class="font-medium text-zinc-900 hover:underline"
						>
							{d.title}
						</a>
						<p class="mt-0.5 text-zinc-600">{d.decision}</p>
						<p class="mt-1 text-xs text-zinc-400">
							{d.decidedAt.toLocaleDateString()}
							{#if d.revisitAt}
								·
								<span class={isOverdue(d.revisitAt) ? 'font-medium text-red-600' : ''}>
									revisit {formatDay(d.revisitAt)}
								</span>
							{/if}
						</p>
					</li>
				{:else}
					<li class="text-sm text-zinc-500">No active decisions for this thread.</li>
				{/each}
			</ul>

			{#if showDecisionForm || form?.decisionErrors}
				<Form
					action="?/recordDecision"
					reset
					success="Decision recorded"
					class="card mt-3 space-y-3 p-3"
				>
					<DecisionFields values={form?.decisionValues} errors={form?.decisionErrors} compact />
					<div class="flex gap-2">
						<SubmitButton size="sm">Save decision</SubmitButton>
						<button
							type="button"
							class="btn btn-ghost btn-sm"
							onclick={() => (showDecisionForm = false)}
						>
							Cancel
						</button>
					</div>
				</Form>
			{:else}
				<button
					type="button"
					class="btn btn-secondary btn-sm mt-3 w-full"
					onclick={() => (showDecisionForm = true)}
				>
					<Scale class="size-3.5" /> Record a decision
				</button>
			{/if}
		</section>
	</aside>
</div>
