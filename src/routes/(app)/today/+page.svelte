<script lang="ts">
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import DateField from '#lib/components/app/DateField.svelte';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CornerDownRight from '@lucide/svelte/icons/corner-down-right';
	import Milestone from '@lucide/svelte/icons/milestone';
	import Plus from '@lucide/svelte/icons/plus';
	import Scale from '@lucide/svelte/icons/scale';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import { Button } from '#lib/components/ui/button/index.js';
	import Message from '#lib/components/app/Message.svelte';
	import List from '#lib/components/app/List.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { concepts } from '#lib/components/app/concepts.js';
	import ItemRow from '#lib/components/items/ItemRow.svelte';
	import { startTour } from '#lib/components/tour/guided.svelte.js';
	import TodayStreak from '#lib/components/streak/TodayStreak.svelte';
	import CaptureBar from '#lib/components/items/CaptureBar.svelte';
	import { addDays, daysBetween, longDayLabel } from '#lib/utils/day.js';
	import { formatDay } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	function goToDay(day: string) {
		if (!day) return;
		const url =
			day === data.today ? resolve('/(app)/today') : `${resolve('/(app)/today')}?day=${day}`;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- the path is resolved above
		void goto(url);
	}

	/** the next stop on a road, one's own first */
	const next = $derived.by(() => {
		const [own] = data.upNext;
		if (own) return { title: own.body.split('\n')[0], path: resolve('/(app)/roadmap') };
		const [w] = data.together;
		return w ? { title: w.next, path: resolve('/(app)/roadmap/walk/[id]', { id: w.id }) } : null;
	});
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

<PageHeader title={longDayLabel(data.day)} tabTitle={isToday ? 'Today' : longDayLabel(data.day)}>
	{#snippet meta()}
		<span class={isToday ? 'font-medium text-primary' : ''}>{relative}</span>
		{#each summary as part (part)}
			<span aria-hidden="true">·</span>
			<span>{part}</span>
		{/each}
	{/snippet}
	{#snippet actions()}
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
			<DateField
				size="sm"
				label="Go to a day"
				clearable={false}
				value={data.day}
				onchange={goToDay}
			/>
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
	{/snippet}
</PageHeader>

{#if isToday && (data.standing.best || next)}
	<TodayStreak standing={data.standing} {next} />
{/if}

<!-- Write here: on another day's page, lines go on that day -->
<CaptureBar
	projects={data.projects}
	today={data.today}
	defaultDay={isToday ? null : data.day}
	class="mb-10"
/>

{#if data.week}
	<p class="-mt-4 mb-10 text-muted-foreground">
		A week has gone by.
		<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved, with a day -->
		<a
			href="{resolve('/(app)/today/week')}?to={data.week}"
			class="font-medium text-primary underline decoration-primary/30 underline-offset-4 hover:decoration-primary"
		>
			Look back at it
		</a>
		<!-- eslint-enable svelte/no-navigation-without-resolve -->
	</p>
{/if}

{#if data.isNew}
	<!-- First visit: explain the building blocks, then get them started -->
	<section class="mb-10 rounded-xl border bg-card p-6 shadow-xs" aria-labelledby="welcome-title">
		<h2 id="welcome-title" class="text-lg font-semibold">Welcome to Sketchroad</h2>
		<p class="mt-1 max-w-2xl text-sm text-muted-foreground">
			Write things down as they come up. Group them into projects, keep open questions in sight
			until they're answered, and record what you decided and why.
		</p>
		<ul class="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
			{#each concepts as c (c.label)}
				<li class="flex gap-3">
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
		<div class="mt-6 flex flex-wrap gap-2">
			<Form action="?/createExample">
				<SubmitButton><Sparkles /> Show me with an example project</SubmitButton>
			</Form>
			<Button variant="outline" href={resolve('/(app)/projects')}>
				<Plus /> Start my own project
			</Button>
			<Button variant="outline" onclick={() => startTour()}>Show me around</Button>
		</div>
	</section>
{/if}

<div class="grid gap-10 lg:grid-cols-[minmax(0,1fr)_20rem]">
	<div class="grid min-w-0 content-start gap-10">
		{#if data.revisitDecisions.length > 0}
			<Section title="Decisions to revisit" count={data.revisitDecisions.length}>
				<List>
					{#each data.revisitDecisions as d (d.id)}
						<li class="flex items-start gap-3 px-4 py-3 text-sm">
							<span class="grid h-6 w-4.5 shrink-0 place-items-center text-warning">
								<Scale class="size-4" />
							</span>
							<div class="min-w-0 flex-1">
								<a
									href={resolve('/(app)/decisions/[id]', { id: d.id })}
									class="text-[15px] leading-6 font-medium hover:underline"
								>
									{d.title}
								</a>
								<p class="mt-0.5 text-xs text-muted-foreground">
									Does it still hold?
									{#if d.revisitAt}· due {formatDay(d.revisitAt)}{/if}
									{#if d.thread}· {d.thread.title}{/if}
								</p>
							</div>
						</li>
					{/each}
				</List>
			</Section>
		{/if}

		{#if data.carried.length > 0}
			<Section title="Still open from earlier days" count={data.carried.length}>
				<List>
					{#each data.carried as item (item.id)}<ItemRow {item} today={data.today} />{/each}
				</List>
			</Section>
		{/if}

		{#if data.upNext.length > 0}
			<!-- from the roadmaps: plan once (or paste the plan), and Today knows what's next -->
			<Section title="Next on your roadmap" count={data.upNext.length}>
				{#snippet action()}
					<Button
						variant="ghost"
						size="sm"
						class="text-muted-foreground"
						href={resolve('/(app)/roadmap')}
					>
						<Milestone /> See the road
					</Button>
				{/snippet}
				<List>
					{#each data.upNext as item (item.id)}<ItemRow {item} today={data.today} />{/each}
				</List>
			</Section>
		{/if}

		{#if data.together.length}
			<Section title="Walking along">
				<List>
					{#each data.together as w (w.id)}
						<li>
							<a
								href={resolve('/(app)/roadmap/walk/[id]', { id: w.id })}
								class="flex items-start gap-3 px-4 py-3 transition hover:bg-muted/30"
							>
								<Milestone class="mt-1 size-4 shrink-0 text-muted-foreground" />
								<span class="min-w-0">
									<span class="block text-[15px] leading-6">{w.next}</span>
									<span class="block text-xs text-muted-foreground">{w.title}, with {w.by}</span>
								</span>
							</a>
						</li>
					{/each}
				</List>
			</Section>
		{/if}

		<Section
			title={isToday ? 'Today' : 'On this day'}
			count={data.items.length ? data.items.length : undefined}
		>
			{#if data.items.length}
				<List>
					{#each data.items as item (item.id)}<ItemRow {item} today={data.today} />{/each}
				</List>
			{:else}
				<Message
					title={offset > 0
						? 'Nothing planned yet'
						: offset < 0
							? 'Nothing was written on this day'
							: 'Nothing written yet today'}
					description={offset > 0
						? 'Anything you write above goes on this day.'
						: offset < 0
							? undefined
							: 'Start with what you’re about to do, or something you just found out.'}
				/>
			{/if}
		</Section>
	</div>

	{#if isToday}
		<aside class="content-start">
			<Section title="Next steps" count={data.nextSteps.length || undefined}>
				{#if data.nextSteps.length}
					<List>
						{#each data.nextSteps as t (t.id)}
							<li>
								<a
									href={resolve('/(app)/projects/[slug]', { slug: t.slug })}
									class="block px-4 py-3 text-sm transition hover:bg-muted/30"
								>
									<span class="block truncate text-xs text-muted-foreground">{t.title}</span>
									<span class="mt-0.5 flex items-start gap-1.5">
										<CornerDownRight class="mt-0.5 size-3.5 shrink-0 text-primary" />
										{t.nextStep}
									</span>
								</a>
							</li>
						{/each}
					</List>
				{:else}
					<Message size="sm" title="Set one on any project page." />
				{/if}
			</Section>
		</aside>
	{/if}
</div>
