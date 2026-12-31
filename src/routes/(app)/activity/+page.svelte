<script lang="ts">
	import { resolve } from '$app/paths';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CircleQuestionMark from '@lucide/svelte/icons/circle-question-mark';
	import Layers from '@lucide/svelte/icons/layers';
	import Milestone from '@lucide/svelte/icons/milestone';
	import NotebookPen from '@lucide/svelte/icons/notebook-pen';
	import Scale from '@lucide/svelte/icons/scale';
	import StickyNote from '@lucide/svelte/icons/sticky-note';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { saidOf, WHAT, type What } from '#lib/activity.js';
	import ConfirmAction from '#lib/components/app/ConfirmAction.svelte';
	import FilterWord from '#lib/components/app/FilterWord.svelte';
	import List from '#lib/components/app/List.svelte';
	import Message from '#lib/components/app/Message.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { terms } from '#lib/terms.js';
	import { dayLabel, daysBetween, longDayLabel } from '#lib/utils/day.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const path = resolve('/(app)/activity');
	const { what, threadId } = $derived(data.filters);
	const to = (f: { what?: string; project?: string; after?: string }) => {
		const q = Object.entries({ what, project: threadId, ...f }).flatMap(([k, v]) =>
			v ? [`${k}=${v}`] : []
		);
		return q.length ? `${path}?${q.join('&')}` : path;
	};
	const icons = {
		project: Layers,
		roadmap: Milestone,
		todo: CircleCheck,
		question: CircleQuestionMark,
		note: StickyNote,
		decision: Scale,
		journal: NotebookPen
	} satisfies Record<What, unknown>;
	const heading = (day: string) =>
		daysBetween(day, data.today) < 2
			? dayLabel(day, data.today)
			: `${longDayLabel(day)}${day.slice(0, 4) === data.today.slice(0, 4) ? '' : `, ${day.slice(0, 4)}`}`;
</script>

<PageHeader title={terms.activity.label}>
	{#snippet sentence()}
		What you did with
		<FilterWord
			label="Kind"
			options={[
				{ label: 'Everything', word: 'everything', href: to({ what: '' }), active: !what },
				...Object.entries(WHAT).map(([id, label]) => ({
					label,
					word: label.toLowerCase(),
					href: to({ what: id }),
					active: what === id
				}))
			]}
		/> in
		<FilterWord
			label="Project"
			options={[
				{
					label: 'Every project',
					word: 'every project',
					href: to({ project: '' }),
					active: !threadId
				},
				...data.places.map((p) => ({
					label: p.title,
					hint: p.gone ? 'Deleted' : undefined,
					href: to({ project: p.id }),
					active: threadId === p.id
				}))
			]}
		/>.
	{/snippet}
</PageHeader>

{#if data.days.length}
	<div class="grid max-w-3xl gap-10">
		{#each data.days as { day, entries } (day)}
			<Section title={heading(day)}>
				<List>
					{#each entries as e (e.id)}
						{@const Icon = e.did === 'deleted' ? Trash2 : (icons[e.what as What] ?? Layers)}
						<li class="flex items-start gap-3 px-4 py-3">
							<Icon class="mt-1 size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
							<div class="min-w-0 flex-1 text-[15px] leading-6 wrap-anywhere">
								<span class="text-muted-foreground">{saidOf(e.what, e.did)}</span>
								{#if e.href}
									<!-- eslint-disable svelte/no-navigation-without-resolve -- the app's own addresses -->
									<a
										href={e.href}
										class="rounded-sm outline-none hover:text-primary hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
									>
										{e.title}
									</a>
									<!-- eslint-enable svelte/no-navigation-without-resolve -->
								{:else}
									<span>{e.title}</span>
								{/if}
								{#if e.detail}
									<p class="line-clamp-2 text-sm text-muted-foreground">{e.detail}</p>
								{/if}
								{#if e.place && e.place !== e.title && !threadId}
									<p class="text-xs text-muted-foreground">{e.place}</p>
								{/if}
							</div>
							<time
								datetime={e.createdAt.toISOString()}
								class="mt-0.5 shrink-0 text-xs leading-6 text-muted-foreground tabular-nums"
							>
								{e.time}
							</time>
						</li>
					{/each}
				</List>
			</Section>
		{/each}
		<div class="flex flex-wrap items-center justify-between gap-2">
			<div class="flex gap-2">
				<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved above -->
				{#if data.paged}<Button variant="outline" href={to({})}>Back to the latest</Button>{/if}
				{#if data.older}
					<Button variant="outline" href={to({ after: data.older })}>Show older</Button>
				{/if}
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</div>
			{#if !data.paged && !what && !threadId}
				<ConfirmAction
					action="?/clear"
					label="Clear the log…"
					question="Clear the whole log?"
					description="Only the log goes. Your projects, roadmaps and everything you wrote stay."
					confirmLabel="Clear it"
					success="Log cleared"
				/>
			{/if}
		</div>
	</div>
{:else if what || threadId}
	<Message kind="none" title="Nothing here yet" description="Choose something else above." />
{:else}
	<Message title="Nothing done yet" description={terms.activity.hint} />
{/if}
