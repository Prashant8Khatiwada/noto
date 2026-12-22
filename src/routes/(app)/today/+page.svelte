<script lang="ts">
	import { resolve } from '$app/paths';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CornerDownRight from '@lucide/svelte/icons/corner-down-right';
	import History from '@lucide/svelte/icons/history';
	import PenLine from '@lucide/svelte/icons/pen-line';
	import Plus from '@lucide/svelte/icons/plus';
	import Scale from '@lucide/svelte/icons/scale';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import Form from '#lib/components/app/Form.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { concepts } from '#lib/components/app/concepts.js';
	import ItemRow from '#lib/components/items/ItemRow.svelte';
	import CaptureBar from '#lib/components/items/CaptureBar.svelte';
	import { addDays, daysBetween, longDayLabel } from '#lib/utils/day.js';
	import { formatDay } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const isToday = $derived(data.day === data.today);
	const offset = $derived(daysBetween(data.today, data.day));
	const relative = $derived(
		offset === 0
			? 'Today'
			: offset === -1
				? 'Yesterday'
				: offset === 1
					? 'Tomorrow'
					: offset < 0
						? `${-offset} days ago`
						: `In ${offset} days`
	);

	const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
	const summary = $derived.by(() => {
		const notes = data.items.filter((i) => i.type === 'NOTE').length;
		const open = data.items.filter((i) => i.status === 'OPEN').length;
		const done = data.items.filter((i) => i.status === 'DONE').length;
		return [notes && plural(notes, 'note'), open && `${open} open`, done && `${done} done`].filter(
			Boolean
		);
	});

	// keyboard: Alt+← / Alt+→ for the previous / next day (not while typing)
	function onkeydown(e: KeyboardEvent) {
		const t = e.target as HTMLElement | null;
		if (!e.altKey || t?.closest('input, textarea, [contenteditable]')) return;
		if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
			e.preventDefault();
			document
				.querySelector<HTMLAnchorElement>(
					e.key === 'ArrowLeft' ? '[data-day-prev]' : '[data-day-next]'
				)
				?.click();
		}
	}
</script>

<svelte:window {onkeydown} />
<svelte:head><title>{isToday ? 'Today' : longDayLabel(data.day)} · Noto</title></svelte:head>

<!-- Day header: which day, and how to get to the others -->
<header class="mb-6 flex flex-wrap items-end justify-between gap-3">
	<div class="min-w-0">
		<p class="text-sm text-muted-foreground">{relative}</p>
		<h1 class="mt-0.5 text-2xl font-semibold tracking-tight">{longDayLabel(data.day)}</h1>
		{#if summary.length}
			<p class="mt-1 text-sm text-muted-foreground">{summary.join(' · ')}</p>
		{/if}
	</div>
	<nav class="flex items-center gap-1" aria-label="Days">
		{#if !isToday}
			<Button variant="outline" size="sm" href={resolve('/(app)/today')}>Today</Button>
		{/if}
		<Button
			variant="ghost"
			size="icon-sm"
			href={addDays(data.day, -1) === data.today
				? resolve('/(app)/today')
				: `${resolve('/(app)/today')}?day=${addDays(data.day, -1)}`}
			aria-label="Previous day"
			title="Previous day (Alt+←)"
			data-day-prev
		>
			<ChevronLeft />
		</Button>
		<form method="GET" action={resolve('/(app)/today')}>
			<input
				type="date"
				name="day"
				value={data.day}
				aria-label="Go to a day"
				title="Go to a day"
				class="h-8 rounded-md border border-input bg-background px-2 text-sm text-muted-foreground"
				onchange={(e) => e.currentTarget.form?.requestSubmit()}
			/>
		</form>
		<Button
			variant="ghost"
			size="icon-sm"
			href={addDays(data.day, 1) === data.today
				? resolve('/(app)/today')
				: `${resolve('/(app)/today')}?day=${addDays(data.day, 1)}`}
			aria-label="Next day"
			title="Next day (Alt+→)"
			data-day-next
		>
			<ChevronRight />
		</Button>
	</nav>
</header>

<!-- Write here: on another day's page, lines go on that day -->
<CaptureBar
	projects={data.projects}
	today={data.today}
	defaultDay={isToday ? null : data.day}
	class="mb-8"
/>

{#if data.isNew}
	<!-- First visit: explain the building blocks, then get them started -->
	<Card.Root class="mb-8">
		<Card.Header>
			<Card.Title>Welcome to Noto</Card.Title>
			<Card.Description>
				Write things down in the box above as they come up, or in Notes at the top right. Group them
				into projects, keep open questions visible until they're answered, and record what you
				decided and why.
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
{/if}

{#if data.revisitDecisions.length > 0}
	<section class="mb-6 rounded-xl border border-warning/40 bg-warning/10 px-4 py-3 text-sm">
		<p class="flex items-center gap-2 font-medium">
			<Scale class="size-4 text-warning" />
			{plural(data.revisitDecisions.length, 'decision')} to revisit: do they still hold?
		</p>
		<ul class="mt-1.5 grid gap-1">
			{#each data.revisitDecisions as d (d.id)}
				<li class="flex flex-wrap items-baseline gap-x-2">
					<a
						href={resolve('/(app)/decisions/[id]', { id: d.id })}
						class="font-medium hover:underline"
					>
						{d.title}
					</a>
					<span class="text-xs text-muted-foreground">
						{#if d.revisitAt}since {formatDay(d.revisitAt)}{/if}
						{#if d.thread}· {d.thread.title}{/if}
					</span>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<div class="grid gap-8 lg:grid-cols-[minmax(0,1fr)_17rem]">
	<div class="grid content-start gap-8">
		{#if data.carried.length > 0}
			<section aria-labelledby="carried-title">
				<h2 id="carried-title" class="flex items-center gap-1.5 text-sm font-semibold">
					<History class="size-4 text-warning" />
					Still open from earlier days
					<span class="font-normal text-muted-foreground">{data.carried.length}</span>
				</h2>
				<p class="text-xs text-muted-foreground">
					They roll over until you finish them, drop them, or move them to another day.
				</p>
				<ul class="mt-2 grid gap-2">
					{#each data.carried as item (item.id)}<ItemRow {item} today={data.today} />{/each}
				</ul>
			</section>
		{/if}

		<section aria-labelledby="day-title">
			<h2 id="day-title" class="text-sm font-semibold">
				{isToday ? 'Today' : 'On this day'}
				{#if data.items.length}
					<span class="font-normal text-muted-foreground">{data.items.length}</span>
				{/if}
			</h2>
			{#if data.items.length}
				<ul class="mt-2 grid gap-2">
					{#each data.items as item (item.id)}<ItemRow {item} today={data.today} />{/each}
				</ul>
			{:else}
				<div
					class="mt-2 flex items-center gap-3 rounded-xl border border-dashed p-5 text-sm text-muted-foreground"
				>
					<PenLine class="size-5 shrink-0" />
					<p>
						{#if offset > 0}
							Nothing planned yet. Anything you write in the box above goes on this day.
						{:else if offset < 0}
							Nothing was written on this day.
						{:else}
							Nothing written yet today. Start with what you're about to do, or something you just
							found out.
						{/if}
					</p>
				</div>
			{/if}
		</section>
	</div>

	{#if isToday}
		<aside aria-labelledby="next-title" class="content-start">
			<h2 id="next-title" class="text-sm font-semibold">Next steps</h2>
			<p class="text-xs text-muted-foreground">Where each project picks up.</p>
			{#if data.nextSteps.length}
				<ul class="mt-2 grid gap-1.5">
					{#each data.nextSteps as t (t.id)}
						<li>
							<a
								href={resolve('/(app)/projects/[slug]', { slug: t.slug })}
								class="block rounded-lg border bg-card px-3 py-2 text-sm transition hover:border-primary/40 hover:bg-accent/40"
							>
								<span class="block truncate text-xs font-medium text-muted-foreground">
									{t.title}
								</span>
								<span class="mt-0.5 flex items-start gap-1.5">
									<CornerDownRight class="mt-0.5 size-3.5 shrink-0 text-primary" />
									{t.nextStep}
								</span>
							</a>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="mt-2 rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground">
					No next steps yet. Open a project and write down the one thing to do next time.
				</p>
			{/if}
		</aside>
	{/if}
</div>
