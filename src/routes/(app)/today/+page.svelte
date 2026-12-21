<script lang="ts">
	import { resolve } from '$app/paths';
	import Layers from '@lucide/svelte/icons/layers';
	import CircleDot from '@lucide/svelte/icons/circle-dot';
	import Scale from '@lucide/svelte/icons/scale';
	import Clock from '@lucide/svelte/icons/clock';
	import CornerDownRight from '@lucide/svelte/icons/corner-down-right';
	import Check from '@lucide/svelte/icons/check';
	import Plus from '@lucide/svelte/icons/plus';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import { formatDay, timeAgo, isOverdue } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let o = $derived(data.overview);

	const firstName = $derived(data.user.name?.split(' ')[0]);
	const hour = new Date().getHours();
	const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
	const today = new Date().toLocaleDateString(undefined, {
		weekday: 'long',
		month: 'long',
		day: 'numeric'
	});
	const overdueCount = $derived(o.openLoops.filter((l) => isOverdue(l.dueAt)).length);
</script>

<header class="mb-6">
	<p class="text-sm text-zinc-500">{today}</p>
	<h1 class="mt-1 text-2xl font-semibold tracking-tight">
		{greeting}{firstName ? `, ${firstName}` : ''}
	</h1>
</header>

<!-- Stats -->
<div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
	<a href={resolve('/(app)/threads')} class="card card-hover p-4">
		<div class="flex items-center gap-2 text-zinc-500"><Layers class="size-4" /></div>
		<p class="mt-2 text-2xl font-semibold tabular-nums">{o.activeCount}</p>
		<p class="text-sm text-zinc-500">Active threads</p>
	</a>
	<a href={resolve('/(app)/open-loops')} class="card card-hover p-4">
		<div class="flex items-center gap-2 text-zinc-500"><CircleDot class="size-4" /></div>
		<p class="mt-2 text-2xl font-semibold tabular-nums">{o.openLoopCount}</p>
		<p class="text-sm text-zinc-500">Open loops</p>
	</a>
	<a
		href={resolve('/(app)/open-loops')}
		class={['card card-hover p-4', overdueCount > 0 && 'border-red-200 bg-red-50/50']}
	>
		<div class={['flex items-center gap-2', overdueCount > 0 ? 'text-red-600' : 'text-zinc-500']}>
			<Clock class="size-4" />
		</div>
		<p class="mt-2 text-2xl font-semibold tabular-nums">{overdueCount}</p>
		<p class="text-sm text-zinc-500">Overdue</p>
	</a>
	<a
		href={resolve('/(app)/decisions')}
		class={[
			'card card-hover p-4',
			o.revisitDecisions.length > 0 && 'border-amber-200 bg-amber-50/50'
		]}
	>
		<div
			class={[
				'flex items-center gap-2',
				o.revisitDecisions.length > 0 ? 'text-amber-600' : 'text-zinc-500'
			]}
		>
			<Scale class="size-4" />
		</div>
		<p class="mt-2 text-2xl font-semibold tabular-nums">{o.revisitDecisions.length}</p>
		<p class="text-sm text-zinc-500">To revisit</p>
	</a>
</div>

{#if o.revisitDecisions.length > 0}
	<section class="card mt-6 border-amber-200 bg-amber-50/60 p-4">
		<h2 class="flex items-center gap-2 text-sm font-semibold text-amber-900">
			<Scale class="size-4" /> Decisions to revisit
		</h2>
		<ul class="mt-2 divide-y divide-amber-200/70">
			{#each o.revisitDecisions as d (d.id)}
				<li class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2 text-sm">
					<div class="min-w-0">
						<a
							href={resolve('/(app)/decisions/[id]', { id: d.id })}
							class="font-medium text-zinc-900 hover:underline"
						>
							{d.title}
						</a>
						<span class="text-zinc-600">: {d.decision}</span>
					</div>
					<span class="text-xs text-amber-800">
						{#if d.revisitAt}revisit {formatDay(d.revisitAt)}{/if}
						{#if d.thread}
							·
							<a
								href={resolve('/(app)/threads/[slug]', { slug: d.thread.slug })}
								class="hover:underline"
							>
								{d.thread.title}
							</a>
						{/if}
					</span>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<div class="mt-8 grid gap-8 lg:grid-cols-5">
	<section class="lg:col-span-3">
		<h2 class="section-title mb-3">Pick up where you left off</h2>
		{#if o.recentThreads.length === 0}
			<EmptyState icon={Sparkles} title="No active threads">
				A thread is anything you're working on: a project, a course, a job search.
				<div class="mt-4">
					<a href={resolve('/(app)/threads')} class="btn btn-primary">
						<Plus class="size-4" /> Start a thread
					</a>
				</div>
			</EmptyState>
		{:else}
			<ul class="space-y-3">
				{#each o.recentThreads as t (t.id)}
					<li>
						<a
							href={resolve('/(app)/threads/[slug]', { slug: t.slug })}
							class="card card-hover block p-4"
						>
							<div class="flex items-center justify-between gap-3">
								<span class="truncate font-medium">{t.title}</span>
								<span class="flex shrink-0 items-center gap-2 text-xs text-zinc-400">
									<Badge value={t.kind} />
									{timeAgo(t.lastActivityAt)}
								</span>
							</div>
							{#if t.entries[0]}
								<p class="mt-2 line-clamp-2 text-sm text-zinc-500">Last: {t.entries[0].body}</p>
							{/if}
							<p
								class={[
									'mt-3 flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-sm',
									t.nextStep ? 'bg-brand-50 text-brand-700' : 'bg-zinc-50 text-zinc-400 italic'
								]}
							>
								<CornerDownRight class="mt-0.5 size-3.5 shrink-0" />
								Next: {t.nextStep ?? 'no next step set'}
							</p>
						</a>
					</li>
				{/each}
			</ul>
		{/if}

		{#if o.staleThreads.length > 0}
			<h2 class="section-title mt-8 mb-3">Going stale</h2>
			<ul class="card divide-y divide-zinc-100">
				{#each o.staleThreads as t (t.id)}
					<li>
						<a
							href={resolve('/(app)/threads/[slug]', { slug: t.slug })}
							class="flex justify-between px-4 py-2.5 text-sm hover:bg-zinc-50"
						>
							<span>{t.title}</span>
							<span class="text-zinc-400">{timeAgo(t.lastActivityAt)}</span>
						</a>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<section class="lg:col-span-2">
		<div class="mb-3 flex items-baseline justify-between">
			<h2 class="section-title">Open loops</h2>
			<a href={resolve('/(app)/open-loops')} class="text-xs text-zinc-500 hover:text-zinc-900">
				View all
			</a>
		</div>
		<ul class="space-y-2">
			{#each o.openLoops as l (l.id)}
				<li
					class={[
						'card flex items-start gap-3 p-3 text-sm',
						isOverdue(l.dueAt) && 'border-red-300 bg-red-50/60'
					]}
				>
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
						<p class="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-zinc-400">
							<Badge value={l.kind} />
							{#if l.thread}
								<a
									href={resolve('/(app)/threads/[slug]', { slug: l.thread.slug })}
									class="hover:text-zinc-700 hover:underline"
								>
									{l.thread.title}
								</a>
							{/if}
							{#if l.dueAt}
								<span class={isOverdue(l.dueAt) ? 'font-medium text-red-600' : ''}>
									· due {timeAgo(l.dueAt)}
								</span>
							{/if}
						</p>
					</div>
				</li>
			{:else}
				<li class="card p-4 text-sm text-zinc-500">Nothing open. Nice.</li>
			{/each}
		</ul>
	</section>
</div>
