<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { formatDay, isOverdue } from '#lib/utils/time.js';
	import DecisionFields from '#lib/components/decisions/DecisionFields.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let thread = $derived(data.thread);
</script>

<a href={resolve('/(app)/threads')} class="text-sm text-neutral-500">← Threads</a>
<h1 class="mt-2 text-2xl font-medium">{thread.title}</h1>
<p class="text-sm text-neutral-500">
	{thread.kind.toLowerCase()} · last active {thread.lastActivityAt.toLocaleString()}
</p>

<section class="mt-6 rounded border bg-neutral-50 p-4">
	<h2 class="mb-2 text-sm font-medium">Next step</h2>
	<form method="POST" action="?/setNextStep" use:enhance class="flex gap-2">
		<input
			name="nextStep"
			value={thread.nextStep ?? ''}
			placeholder="What should you do next time?"
			class="flex-1 rounded border px-3 py-2"
		/>
		<button class="rounded border px-3">Save</button>
	</form>
</section>

<div class="mt-6 grid gap-6 lg:grid-cols-3">
	<section class="lg:col-span-2">
		<h2 class="mb-2 text-sm font-medium">Capture</h2>
		<form
			method="POST"
			action="?/addEntry"
			use:enhance={() =>
				async ({ update }) =>
					update({ reset: true })}
			class="flex flex-col gap-2"
		>
			<textarea
				name="body"
				rows="3"
				placeholder="What did you learn, notice or decide?"
				class="rounded border px-3 py-2"></textarea>
			<div class="flex gap-2">
				<select name="kind" class="rounded border px-2 text-sm">
					<option value="NOTE">note</option>
					<option value="DISCOVERY">discovery</option>
					<option value="DECISION">decision</option>
					<option value="LINK">link</option>
				</select>
				<button class="rounded bg-black px-4 py-2 text-sm text-white">Add entry</button>
			</div>
			{#if form?.entryError}<p class="text-sm text-red-600">{form.entryError}</p>{/if}
		</form>

		<ul class="mt-6 space-y-3">
			{#each thread.entries as e (e.id)}
				<li class="rounded border p-3">
					<p class="mb-1 text-xs text-neutral-400">
						{e.kind.toLowerCase()} · {e.createdAt.toLocaleString()}
					</p>
					<p class="text-sm whitespace-pre-wrap">{e.body}</p>
				</li>
			{:else}
				<li class="text-sm text-neutral-500">No entries yet.</li>
			{/each}
		</ul>
	</section>

	<section>
		<h2 class="mb-2 text-sm font-medium">Open loops</h2>
		<form
			method="POST"
			action="?/addLoop"
			use:enhance={() =>
				async ({ update }) =>
					update({ reset: true })}
			class="mb-3 flex flex-col gap-2"
		>
			<input
				name="title"
				placeholder="Unanswered question or follow-up"
				class="rounded border px-3 py-2 text-sm"
			/>
			<select name="kind" class="rounded border px-2 py-1 text-sm">
				<option value="QUESTION">question</option>
				<option value="FOLLOW_UP">follow-up</option>
				<option value="TODO">todo</option>
			</select>
			<button class="rounded border px-3 py-1.5 text-sm">Add loop</button>
			{#if form?.loopError}<p class="text-sm text-red-600">{form.loopError}</p>{/if}
		</form>

		<ul class="space-y-2">
			{#each thread.openLoops as l (l.id)}
				<li class="rounded border p-3 text-sm">
					<p>{l.title}</p>
					<p class="text-xs text-neutral-400">{l.kind.toLowerCase().replace('_', ' ')}</p>
					<form method="POST" action="?/resolveLoop" use:enhance class="mt-2 flex gap-1">
						<input type="hidden" name="id" value={l.id} />
						<input
							name="resolution"
							placeholder="How was it resolved?"
							class="flex-1 rounded border px-2 py-1 text-xs"
						/>
						<button class="rounded border px-2 text-xs">Resolve</button>
					</form>
				</li>
			{:else}
				<li class="text-sm text-neutral-500">Nothing open.</li>
			{/each}
		</ul>
	</section>
</div>

<section class="mt-8">
	<div class="mb-2 flex items-baseline justify-between">
		<h2 class="text-sm font-medium">Decisions</h2>
		<a
			href="{resolve('/(app)/decisions')}?status=ALL&thread={thread.id}"
			class="text-xs text-neutral-500 underline"
		>
			All decisions for this thread
		</a>
	</div>
	<div class="grid gap-6 lg:grid-cols-3">
		<ul class="space-y-2 lg:col-span-2">
			{#each data.decisions as d (d.id)}
				<li class="rounded border p-3 text-sm">
					<a href={resolve('/(app)/decisions/[id]', { id: d.id })} class="font-medium underline">
						{d.title}
					</a>
					<p class="mt-1 text-neutral-700">{d.decision}</p>
					<p class="mt-1 text-xs text-neutral-400">
						decided {d.decidedAt.toLocaleDateString()}
						{#if d.revisitAt}
							·
							<span class={isOverdue(d.revisitAt) ? 'font-medium text-red-600' : ''}>
								revisit {formatDay(d.revisitAt)}
							</span>
						{/if}
					</p>
				</li>
			{:else}
				<li class="text-sm text-neutral-500">No active decisions for this thread.</li>
			{/each}
		</ul>
		<form
			method="POST"
			action="?/recordDecision"
			use:enhance={() =>
				async ({ update }) =>
					update({ reset: true })}
			class="flex flex-col gap-2 rounded border p-3"
		>
			<p class="text-sm font-medium">Record a decision</p>
			<DecisionFields values={form?.decisionValues} errors={form?.decisionErrors} compact />
			<button class="rounded border px-3 py-1.5 text-sm">Save decision</button>
		</form>
	</div>
</section>
