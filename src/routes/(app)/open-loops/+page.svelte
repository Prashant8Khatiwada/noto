<script lang="ts">
	import { resolve } from '$app/paths';
	import Check from '@lucide/svelte/icons/check';
	import Plus from '@lucide/svelte/icons/plus';
	import Undo2 from '@lucide/svelte/icons/undo-2';
	import CircleDot from '@lucide/svelte/icons/circle-dot';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import SubmitButton from '#lib/components/ui/SubmitButton.svelte';
	import { humanize } from '#lib/components/ui/tones.js';
	import { LOOP_KINDS, LOOP_STATUSES } from '#lib/schemas/open-loop.js';
	import { timeAgo, isOverdue } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const statuses = [...LOOP_STATUSES, 'ALL'] as const;
	const kinds = ['ALL', ...LOOP_KINDS] as const;

	// Which loop has its "resolve with a note" box open
	let notingLoop = $state<string | null>(null);
</script>

<PageHeader
	title="Open loops"
	description="Every unresolved question, follow-up and todo, across all your threads."
/>

<Form action="?/create" reset success="Loop added" class="card flex flex-wrap gap-2 p-3">
	<input
		name="title"
		placeholder="Question, follow-up or todo"
		required
		aria-label="Loop title"
		class="input min-w-56 flex-1"
	/>
	<select name="kind" class="input w-auto" aria-label="Kind">
		{#each LOOP_KINDS as k (k)}<option value={k}>{humanize(k)}</option>{/each}
	</select>
	<select name="threadId" class="input w-auto max-w-48" aria-label="Thread">
		<option value="">No thread</option>
		{#each data.threads as t (t.id)}<option value={t.id}>{t.title}</option>{/each}
	</select>
	<input type="date" name="dueAt" class="input w-auto" aria-label="Due date" title="Due date" />
	<SubmitButton><Plus class="size-4" /> Add</SubmitButton>
	{#if form?.createError}<p class="w-full text-sm text-red-600">{form.createError}</p>{/if}
</Form>

<div class="mt-6 flex flex-wrap items-center justify-between gap-3">
	<nav class="flex rounded-lg bg-zinc-200/60 p-1 text-sm" aria-label="Status">
		{#each statuses as s (s)}
			{@const active = data.filters.status === s}
			<a
				href="{resolve('/(app)/open-loops')}?status={s}&kind={data.filters.kind}"
				aria-current={active ? 'page' : undefined}
				class={[
					'flex items-center gap-1.5 rounded-md px-3 py-1 font-medium transition',
					active ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-500 hover:text-zinc-900'
				]}
			>
				{humanize(s)}
				{#if s !== 'ALL'}<span class="text-xs text-zinc-400 tabular-nums">
						({data.counts[s]})
					</span>{/if}
			</a>
		{/each}
	</nav>
	<nav class="flex flex-wrap gap-1" aria-label="Kind">
		{#each kinds as k (k)}
			{@const active = data.filters.kind === k}
			<a
				href="{resolve('/(app)/open-loops')}?status={data.filters.status}&kind={k}"
				aria-current={active ? 'page' : undefined}
				class={[
					'rounded-full px-2.5 py-1 text-xs font-medium transition',
					active ? 'bg-zinc-900 text-white' : 'text-zinc-500 hover:bg-zinc-200/60'
				]}
			>
				{humanize(k)}
			</a>
		{/each}
	</nav>
</div>

<ul class="mt-4 space-y-2">
	{#each data.loops as l (l.id)}
		{@const open = l.status === 'OPEN'}
		{@const overdue = open && isOverdue(l.dueAt)}
		<li
			class={['card p-3 text-sm', overdue && 'border-red-300 bg-red-50/60', !open && 'opacity-70']}
		>
			<div class="flex items-start gap-3">
				{#if open}
					<Form action="?/resolve" success="Loop resolved">
						<input type="hidden" name="id" value={l.id} />
						<button
							class="group mt-0.5 grid size-4.5 place-items-center rounded-full border border-zinc-300 bg-white transition hover:border-emerald-500 hover:bg-emerald-50"
							title="Mark resolved"
							aria-label="Mark resolved"
						>
							<Check class="size-3 text-emerald-600 opacity-0 group-hover:opacity-100" />
						</button>
					</Form>
				{:else}
					<span
						class="mt-0.5 grid size-4.5 place-items-center rounded-full bg-zinc-200 text-zinc-500"
					>
						<Check class="size-3" />
					</span>
				{/if}

				<div class="min-w-0 flex-1">
					<p class={['text-zinc-800', l.status === 'RESOLVED' && 'line-through']}>{l.title}</p>
					<p class="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-zinc-400">
						<Badge value={l.kind} />
						{#if !open}<Badge value={l.status} />{/if}
						{#if l.thread}
							<a
								href={resolve('/(app)/threads/[slug]', { slug: l.thread.slug })}
								class="hover:text-zinc-700 hover:underline"
							>
								{l.thread.title}
							</a>
						{/if}
						{#if l.dueAt}<span class={overdue ? 'font-medium text-red-600' : ''}>
								· due {timeAgo(l.dueAt)}
							</span>{/if}
						<span>· created {timeAgo(l.createdAt)}</span>
					</p>
					{#if l.resolution}
						<p class="mt-2 rounded-md bg-zinc-50 px-2 py-1 text-xs text-zinc-600">
							Resolution: {l.resolution}
						</p>
					{/if}
				</div>

				<div class="flex shrink-0 items-center gap-1">
					{#if open}
						<button
							type="button"
							class="btn btn-ghost btn-sm"
							onclick={() => (notingLoop = notingLoop === l.id ? null : l.id)}
						>
							{notingLoop === l.id ? 'Cancel' : 'Add note'}
						</button>
						<Form action="?/drop" success="Loop dropped">
							<input type="hidden" name="id" value={l.id} />
							<SubmitButton variant="ghost" size="sm" title="Drop: no longer relevant">
								Drop
							</SubmitButton>
						</Form>
					{:else}
						<Form action="?/reopen" success="Loop reopened">
							<input type="hidden" name="id" value={l.id} />
							<SubmitButton variant="ghost" size="sm">
								<Undo2 class="size-3.5" /> Reopen
							</SubmitButton>
						</Form>
					{/if}
				</div>
			</div>

			{#if open && notingLoop === l.id}
				<Form action="?/resolve" success="Loop resolved" class="mt-2 ml-7.5 flex gap-1.5">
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
		<li>
			<EmptyState icon={CircleDot} title="No loops match these filters.">
				Open loops are the questions and todos you don't want to forget.
			</EmptyState>
		</li>
	{/each}
</ul>
