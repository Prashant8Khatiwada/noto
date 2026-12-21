<script lang="ts">
	import { resolve } from '$app/paths';
	import Layers from '@lucide/svelte/icons/layers';
	import ListChecks from '@lucide/svelte/icons/list-checks';
	import Scale from '@lucide/svelte/icons/scale';
	import Clock from '@lucide/svelte/icons/clock';
	import CornerDownRight from '@lucide/svelte/icons/corner-down-right';
	import Check from '@lucide/svelte/icons/check';
	import Plus from '@lucide/svelte/icons/plus';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import Form from '#lib/components/app/Form.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import KindBadge from '#lib/components/app/KindBadge.svelte';
	import { concepts } from '#lib/components/app/concepts.js';
	import { terms } from '#lib/terms.js';
	import { cn } from '#lib/utils.js';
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

<svelte:head><title>Today · Noto</title></svelte:head>

<header class="mb-6">
	<p class="text-sm text-muted-foreground">{today}</p>
	<h1 class="mt-1 text-2xl font-semibold tracking-tight">
		{data.isNew ? 'Welcome to Noto' : greeting}{firstName ? `, ${firstName}` : ''}
	</h1>
</header>

{#if data.isNew}
	<!-- First visit: explain the four building blocks, then get them started -->
	<Card.Root>
		<Card.Header>
			<Card.Title>Noto remembers where you left off</Card.Title>
			<Card.Description>
				Keep each thing you're working on as a project, with its tasks, notes and decisions in one
				place. Come back to Today any time to see what's due and what to do next.
			</Card.Description>
		</Card.Header>
		<Card.Content>
			<ul class="grid gap-3 sm:grid-cols-2">
				{#each concepts as c (c.label)}
					<li class="flex gap-3 rounded-lg border bg-background p-3">
						<span class="grid size-9 shrink-0 place-items-center rounded-lg {c.tone}">
							<c.icon class="size-4.5" />
						</span>
						<div class="min-w-0 text-sm">
							<p class="font-medium">{c.label}</p>
							<p class="text-muted-foreground">{c.hint}</p>
						</div>
					</li>
				{/each}
			</ul>
		</Card.Content>
		<Card.Footer class="flex flex-wrap gap-2">
			<Form action="?/createExample">
				<SubmitButton size="lg"><Sparkles /> Show me with an example project</SubmitButton>
			</Form>
			<Button size="lg" variant="outline" href={resolve('/(app)/projects')}>
				<Plus /> Start my own project
			</Button>
		</Card.Footer>
	</Card.Root>
{:else}
	<!-- Stats -->
	<div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
		<a
			href={resolve('/(app)/tasks')}
			class={cn(
				'rounded-xl border bg-card p-4 transition hover:shadow-md',
				overdueCount > 0 && 'border-destructive/30 bg-destructive/5'
			)}
		>
			<Clock
				class={cn('size-4', overdueCount > 0 ? 'text-destructive' : 'text-muted-foreground')}
			/>
			<p class="mt-2 text-2xl font-semibold tabular-nums">{overdueCount}</p>
			<p class="text-sm text-muted-foreground">Overdue tasks</p>
		</a>
		<a
			href={resolve('/(app)/tasks')}
			class="rounded-xl border bg-card p-4 transition hover:shadow-md"
		>
			<ListChecks class="size-4 text-muted-foreground" />
			<p class="mt-2 text-2xl font-semibold tabular-nums">{o.openLoopCount}</p>
			<p class="text-sm text-muted-foreground">Open tasks</p>
		</a>
		<a
			href={resolve('/(app)/projects')}
			class="rounded-xl border bg-card p-4 transition hover:shadow-md"
		>
			<Layers class="size-4 text-muted-foreground" />
			<p class="mt-2 text-2xl font-semibold tabular-nums">{o.activeCount}</p>
			<p class="text-sm text-muted-foreground">Active projects</p>
		</a>
		<a
			href={resolve('/(app)/decisions')}
			class={cn(
				'rounded-xl border bg-card p-4 transition hover:shadow-md',
				o.revisitDecisions.length > 0 && 'border-warning/40 bg-warning/10'
			)}
		>
			<Scale
				class={cn(
					'size-4',
					o.revisitDecisions.length > 0 ? 'text-warning' : 'text-muted-foreground'
				)}
			/>
			<p class="mt-2 text-2xl font-semibold tabular-nums">{o.revisitDecisions.length}</p>
			<p class="text-sm text-muted-foreground">Decisions to revisit</p>
		</a>
	</div>

	{#if o.revisitDecisions.length > 0}
		<section class="mt-6 rounded-xl border border-warning/40 bg-warning/10 p-4">
			<h2 class="flex items-center gap-2 text-sm font-semibold">
				<Scale class="size-4 text-warning" /> Time to revisit these decisions
			</h2>
			<p class="text-xs text-muted-foreground">
				Do they still hold? Open one to supersede or reverse it.
			</p>
			<ul class="mt-2 divide-y divide-warning/20">
				{#each o.revisitDecisions as d (d.id)}
					<li class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2 text-sm">
						<div class="min-w-0">
							<a
								href={resolve('/(app)/decisions/[id]', { id: d.id })}
								class="font-medium hover:underline"
							>
								{d.title}
							</a>
							<p class="text-muted-foreground">{d.decision}</p>
						</div>
						<span class="text-xs text-muted-foreground">
							{#if d.revisitAt}revisit {formatDay(d.revisitAt)}{/if}
							{#if d.thread}· {d.thread.title}{/if}
						</span>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<div class="mt-8 grid gap-8 lg:grid-cols-5">
		<!-- Tasks first: that's what people come to Today for -->
		<section class="lg:order-2 lg:col-span-2">
			<div class="mb-3 flex items-baseline justify-between">
				<h2 class="text-sm font-semibold">{terms.tasks.label}</h2>
				<a
					href={resolve('/(app)/tasks')}
					class="text-xs text-muted-foreground hover:text-foreground"
				>
					View all
				</a>
			</div>
			<ul class="grid gap-2">
				{#each o.openLoops as l (l.id)}
					{@const overdue = isOverdue(l.dueAt)}
					<li
						class={cn(
							'flex items-start gap-3 rounded-xl border bg-card p-3 text-sm',
							overdue && 'border-destructive/30 bg-destructive/5'
						)}
					>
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
							<p class="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
								<KindBadge value={l.kind} />
								{#if l.thread}
									<a
										href={resolve('/(app)/projects/[slug]', { slug: l.thread.slug })}
										class="hover:text-foreground hover:underline"
									>
										{l.thread.title}
									</a>
								{/if}
								{#if l.dueAt}
									<span class={overdue ? 'font-medium text-destructive' : ''}>
										· due {timeAgo(l.dueAt)}
									</span>
								{/if}
							</p>
						</div>
					</li>
				{:else}
					<li class="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
						Nothing to do. Add tasks from any project or the Tasks page.
					</li>
				{/each}
			</ul>
		</section>

		<section class="lg:order-1 lg:col-span-3">
			<h2 class="mb-3 text-sm font-semibold">Pick up where you left off</h2>
			{#if o.recentThreads.length === 0}
				<div class="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
					No active projects.
					<Button variant="link" href={resolve('/(app)/projects')}>Start one</Button>
				</div>
			{:else}
				<ul class="grid gap-3">
					{#each o.recentThreads as t (t.id)}
						<li>
							<a
								href={resolve('/(app)/projects/[slug]', { slug: t.slug })}
								class="group block rounded-xl border bg-card p-4 transition hover:shadow-md"
							>
								<div class="flex items-center justify-between gap-3">
									<span class="truncate font-medium">{t.title}</span>
									<span class="flex shrink-0 items-center gap-2 text-xs text-muted-foreground">
										<KindBadge value={t.kind} />
										{timeAgo(t.lastActivityAt)}
									</span>
								</div>
								{#if t.entries[0]}
									<p class="mt-2 line-clamp-2 text-sm text-muted-foreground">
										Last note: {t.entries[0].body}
									</p>
								{/if}
								<p
									class={cn(
										'mt-3 flex items-start gap-1.5 rounded-lg px-2.5 py-1.5 text-sm',
										t.nextStep
											? 'bg-accent text-accent-foreground'
											: 'bg-muted text-muted-foreground italic'
									)}
								>
									<CornerDownRight class="mt-0.5 size-3.5 shrink-0" />
									<span class="flex-1">Next: {t.nextStep ?? 'no next step set'}</span>
									<ArrowRight
										class="mt-0.5 size-3.5 opacity-0 transition group-hover:opacity-100"
									/>
								</p>
							</a>
						</li>
					{/each}
				</ul>
			{/if}

			{#if o.staleThreads.length > 0}
				<h2 class="mt-8 mb-1 text-sm font-semibold">Going quiet</h2>
				<p class="mb-3 text-xs text-muted-foreground">No activity for over a week. Still on?</p>
				<ul class="divide-y rounded-xl border bg-card">
					{#each o.staleThreads as t (t.id)}
						<li>
							<a
								href={resolve('/(app)/projects/[slug]', { slug: t.slug })}
								class="flex justify-between px-4 py-2.5 text-sm hover:bg-muted/50"
							>
								<span>{t.title}</span>
								<span class="text-muted-foreground">{timeAgo(t.lastActivityAt)}</span>
							</a>
						</li>
					{/each}
				</ul>
			{/if}
		</section>
	</div>
{/if}
