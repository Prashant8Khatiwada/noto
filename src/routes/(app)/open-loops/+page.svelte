<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { LOOP_KINDS, LOOP_STATUSES } from '#lib/schemas/open-loop.js';
	import { timeAgo, isOverdue } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	const statuses = [...LOOP_STATUSES, 'ALL'] as const;
	const kinds = ['ALL', ...LOOP_KINDS] as const;
	const label = (s: string) => s.toLowerCase().replace('_', ' ');
</script>

<h1 class="text-xl font-medium">Open loops</h1>

<form
	method="POST"
	action="?/create"
	use:enhance={() =>
		async ({ update }) =>
			update({ reset: true })}
	class="mt-4 flex flex-wrap gap-2 rounded border p-3"
>
	<input
		name="title"
		placeholder="Question, follow-up or todo"
		required
		class="min-w-64 flex-1 rounded border px-3 py-2 text-sm"
	/>
	<select name="kind" class="rounded border px-2 text-sm">
		{#each LOOP_KINDS as k (k)}<option value={k}>{label(k)}</option>{/each}
	</select>
	<select name="threadId" class="rounded border px-2 text-sm">
		<option value="">No thread</option>
		{#each data.threads as t (t.id)}<option value={t.id}>{t.title}</option>{/each}
	</select>
	<input type="date" name="dueAt" class="rounded border px-2 text-sm" />
	<button class="rounded bg-black px-4 py-2 text-sm text-white">Add</button>
	{#if form?.createError}<p class="w-full text-sm text-red-600">{form.createError}</p>{/if}
</form>

<div class="mt-6 flex flex-wrap items-center gap-4 text-sm">
	<div class="flex gap-1">
		{#each statuses as s (s)}
			<a
				href="{resolve('/(app)/open-loops')}?status={s}&kind={data.filters.kind}"
				class="rounded px-3 py-1 {data.filters.status === s
					? 'bg-black text-white'
					: 'border hover:bg-neutral-50'}"
			>
				{label(s)}{#if s !== 'ALL'}&nbsp;({data.counts[s]}){/if}
			</a>
		{/each}
	</div>
	<div class="flex gap-1">
		{#each kinds as k (k)}
			<a
				href="{resolve('/(app)/open-loops')}?status={data.filters.status}&kind={k}"
				class="rounded px-2 py-1 text-xs {data.filters.kind === k
					? 'bg-neutral-200 font-medium'
					: 'text-neutral-500 hover:bg-neutral-50'}"
			>
				{label(k)}
			</a>
		{/each}
	</div>
</div>

<ul class="mt-4 space-y-2">
	{#each data.loops as l (l.id)}
		<li
			class="rounded border p-3 text-sm
				{l.status === 'OPEN' && isOverdue(l.dueAt) ? 'border-red-300 bg-red-50' : ''}
				{l.status !== 'OPEN' ? 'opacity-60' : ''}"
		>
			<div class="flex items-start justify-between gap-4">
				<div>
					<p class={l.status === 'RESOLVED' ? 'line-through' : ''}>{l.title}</p>
					<p class="mt-1 text-xs text-neutral-400">
						{label(l.kind)}
						{#if l.thread}
							·
							<a href={resolve('/(app)/threads/[slug]', { slug: l.thread.slug })} class="underline">
								{l.thread.title}
							</a>
						{/if}
						{#if l.dueAt}· due {timeAgo(l.dueAt)}{/if}
						· created {timeAgo(l.createdAt)}
					</p>
					{#if l.resolution}
						<p class="mt-1 text-xs text-neutral-600">Resolution: {l.resolution}</p>
					{/if}
				</div>

				{#if l.status === 'OPEN'}
					<form method="POST" action="?/drop" use:enhance>
						<input type="hidden" name="id" value={l.id} />
						<button class="text-xs text-neutral-400 underline">Drop</button>
					</form>
				{:else}
					<form method="POST" action="?/reopen" use:enhance>
						<input type="hidden" name="id" value={l.id} />
						<button class="text-xs underline">Reopen</button>
					</form>
				{/if}
			</div>

			{#if l.status === 'OPEN'}
				<form method="POST" action="?/resolve" use:enhance class="mt-2 flex gap-1">
					<input type="hidden" name="id" value={l.id} />
					<input
						name="resolution"
						placeholder="How was it resolved? (optional)"
						class="flex-1 rounded border px-2 py-1 text-xs"
					/>
					<button class="rounded border px-2 text-xs">Resolve</button>
				</form>
			{/if}
		</li>
	{:else}
		<li class="text-sm text-neutral-500">No loops match these filters.</li>
	{/each}
</ul>
