<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { formatDay, timeAgo, isOverdue } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let o = $derived(data.overview);
</script>

<h1 class="text-2xl font-medium">Today</h1>
<p class="text-sm text-neutral-500">Your context, ready when you need it.</p>

<div class="mt-6 grid max-w-md grid-cols-2 gap-3">
	<a href={resolve('/(app)/threads')} class="rounded border p-4 hover:bg-neutral-50">
		<p class="text-2xl font-medium">{o.activeCount}</p>
		<p class="text-sm text-neutral-500">Active threads</p>
	</a>
	<a href={resolve('/(app)/open-loops')} class="rounded border p-4 hover:bg-neutral-50">
		<p class="text-2xl font-medium">{o.openLoopCount}</p>
		<p class="text-sm text-neutral-500">Open loops</p>
	</a>
</div>

{#if o.revisitDecisions.length > 0}
	<section class="mt-8 rounded border border-amber-300 bg-amber-50 p-4">
		<h2 class="mb-2 text-sm font-medium">Decisions to revisit</h2>
		<ul class="space-y-2 text-sm">
			{#each o.revisitDecisions as d (d.id)}
				<li>
					<a href={resolve('/(app)/decisions/[id]', { id: d.id })} class="font-medium underline">
						{d.title}
					</a>
					<span class="text-neutral-600">: {d.decision}</span>
					<span class="text-xs text-neutral-500">
						{#if d.revisitAt}· revisit {formatDay(d.revisitAt)}{/if}
						{#if d.thread}
							·
							<a href={resolve('/(app)/threads/[slug]', { slug: d.thread.slug })} class="underline">
								{d.thread.title}
							</a>
						{/if}
					</span>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<div class="mt-8 grid gap-8 lg:grid-cols-3">
	<section class="lg:col-span-2">
		<h2 class="mb-3 text-sm font-medium">Pick up where you left off</h2>
		{#if o.recentThreads.length === 0}
			<p class="text-sm text-neutral-500">
				No active threads. <a href={resolve('/(app)/threads')} class="underline">Start one</a>.
			</p>
		{:else}
			<ul class="space-y-3">
				{#each o.recentThreads as t (t.id)}
					<li>
						<a
							href={resolve('/(app)/threads/[slug]', { slug: t.slug })}
							class="block rounded border p-4 hover:bg-neutral-50"
						>
							<div class="flex items-center justify-between">
								<span class="font-medium">{t.title}</span>
								<span class="text-xs text-neutral-400">
									{t.kind.toLowerCase()} · {timeAgo(t.lastActivityAt)}
								</span>
							</div>
							{#if t.entries[0]}
								<p class="mt-2 line-clamp-2 text-sm text-neutral-600">Last: {t.entries[0].body}</p>
							{/if}
							<p class="mt-2 text-sm {t.nextStep ? 'text-neutral-900' : 'text-neutral-400 italic'}">
								Next: {t.nextStep ?? 'no next step set'}
							</p>
						</a>
					</li>
				{/each}
			</ul>
		{/if}

		{#if o.staleThreads.length > 0}
			<h2 class="mt-8 mb-3 text-sm font-medium">Going stale</h2>
			<ul class="divide-y rounded border">
				{#each o.staleThreads as t (t.id)}
					<li>
						<a
							href={resolve('/(app)/threads/[slug]', { slug: t.slug })}
							class="flex justify-between px-4 py-2 text-sm hover:bg-neutral-50"
						>
							<span>{t.title}</span>
							<span class="text-neutral-400">{timeAgo(t.lastActivityAt)}</span>
						</a>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section>
		<h2 class="mb-3 text-sm font-medium">Open loops</h2>
		<ul class="space-y-2">
			{#each o.openLoops as l (l.id)}
				<li
					class="rounded border p-3 text-sm {isOverdue(l.dueAt) ? 'border-red-300 bg-red-50' : ''}"
				>
					<p>{l.title}</p>
					<p class="mt-1 text-xs text-neutral-400">
						{l.kind.toLowerCase().replace('_', ' ')}
						{#if l.thread}
							· <a
								href={resolve('/(app)/threads/[slug]', { slug: l.thread.slug })}
								class="underline"
							>
								{l.thread.title}
							</a>{/if}
						{#if l.dueAt}
							· due {timeAgo(l.dueAt)}{/if}
					</p>
					<form method="POST" action="?/resolveLoop" use:enhance class="mt-2">
						<input type="hidden" name="id" value={l.id} />
						<button class="text-xs underline">Mark resolved</button>
					</form>
				</li>
			{:else}
				<li class="text-sm text-neutral-500">Nothing open. Nice.</li>
			{/each}
		</ul>
	</section>
</div>
