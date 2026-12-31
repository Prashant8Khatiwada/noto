<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CircleQuestionMark from '@lucide/svelte/icons/circle-question-mark';
	import ProjectsIcon from '#lib/components/app/icons/ProjectsIcon.svelte';
	import RoadmapIcon from '#lib/components/app/icons/RoadmapIcon.svelte';
	import JournalIcon from '#lib/components/app/icons/JournalIcon.svelte';
	import DecisionIcon from '#lib/components/app/icons/DecisionIcon.svelte';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import StickyNote from '@lucide/svelte/icons/sticky-note';
	import Trash2 from '@lucide/svelte/icons/trash-2';
	import { toast } from 'svelte-sonner';
	import { BY, grouped, saidOf, summed, WHAT, type What } from '#lib/activity.js';
	import { confirm } from '#lib/components/app/confirm.svelte.js';
	import Fold from '#lib/components/app/Fold.svelte';
	import FilterWord from '#lib/components/app/FilterWord.svelte';
	import List from '#lib/components/app/List.svelte';
	import Message from '#lib/components/app/Message.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { terms } from '#lib/terms.js';
	import { cn } from '#lib/utils.js';
	import { dayLabel, daysBetween, longDayLabel } from '#lib/utils/day.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	type Entry = PageProps['data']['days'][number]['entries'][number];

	const path = resolve('/(app)/activity');
	const { what, threadId } = $derived(data.filters);
	const to = (f: { what?: string; project?: string; after?: string; by?: string }) => {
		const q = Object.entries({
			what,
			project: threadId,
			by: data.by === data.usual ? '' : data.by,
			...f
		}).flatMap(([k, v]) => (v ? [`${k}=${v}`] : []));
		return q.length ? `${path}?${q.join('&')}` : path;
	};
	const icons = {
		project: ProjectsIcon,
		roadmap: RoadmapIcon,
		todo: CircleCheck,
		question: CircleQuestionMark,
		note: StickyNote,
		decision: DecisionIcon,
		journal: JournalIcon
	} satisfies Record<What, unknown>;
	/** opened or closed by hand; else the latest day is open, of the others one line says enough */
	const opened = $state<Record<string, boolean>>({});

	let clearing = $state<HTMLFormElement>();
	async function clear() {
		const yes = await confirm({
			title: 'Clear the whole log?',
			description: 'Only the log goes. Your projects, roadmaps and everything you wrote stay.',
			confirmLabel: 'Clear it',
			destructive: true
		});
		if (yes) clearing?.requestSubmit();
	}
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
					href: to({ project: '', by: '' }),
					active: !threadId
				},
				...data.places.map((p) => ({
					label: p.title,
					hint: p.gone ? 'Deleted' : undefined,
					href: to({ project: p.id, by: '' }),
					active: threadId === p.id
				}))
			]}
		/>, sorted by
		<FilterWord
			label="Sorted by"
			options={[
				data.usual,
				...(['project', 'kind', 'time'] as const).filter((b) => b !== data.usual)
			]
				.filter((b) => !(threadId && b === 'project'))
				.map((b) => ({
					label: { project: 'Project', kind: 'Kind', time: 'Time' }[b],
					word: BY[b],
					href: to({ by: b === data.usual ? '' : b }),
					active: data.by === b
				}))}
		/>.
	{/snippet}
	{#snippet actions()}
		{#if data.days.length || what || threadId}
			<DropdownMenu.Root>
				<DropdownMenu.Trigger>
					{#snippet child({ props })}
						<Button {...props} variant="outline" size="icon" aria-label="More for the log">
							<Ellipsis />
						</Button>
					{/snippet}
				</DropdownMenu.Trigger>
				<DropdownMenu.Content align="end" class="w-48">
					<DropdownMenu.Item variant="destructive" onSelect={clear}>
						<Trash2 /> Clear the log…
					</DropdownMenu.Item>
				</DropdownMenu.Content>
			</DropdownMenu.Root>
		{/if}
	{/snippet}
</PageHeader>

<form
	bind:this={clearing}
	method="POST"
	action="?/clear"
	hidden
	use:enhance={() =>
		async ({ result, update }) => {
			await update();
			if (result.type === 'success') toast.success('Log cleared');
			else if (result.type !== 'redirect') toast.error('That did not work. Try again.');
		}}
>
	<input type="hidden" name="confirm" value="1" />
</form>

{#snippet row(e: Entry, inside: boolean)}
	{@const Icon = e.did === 'deleted' ? Trash2 : (icons[e.what as What] ?? ProjectsIcon)}
	<li class={cn('flex items-start gap-3 px-4 py-3', inside && 'sm:pl-11')}>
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
			{#if e.times > 1}
				<p class="text-xs text-muted-foreground">On and off, {e.times} times</p>
			{/if}
			{#if e.place && e.place !== e.title && !threadId && !(inside && data.by === 'project')}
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
{/snippet}

{#if data.days.length}
	<div class="grid gap-10">
		{#each data.days as { day, entries }, i (day)}
			<Section title={heading(day)}>
				<List>
					{#if data.by === 'time'}
						{#each entries as e (e.id)}{@render row(e, false)}{/each}
					{:else}
						{#each grouped(entries, data.by) as g (g.name)}
							{#if g.entries.length === 1}
								{@render row(g.entries[0], false)}
							{:else}
								{@const id = `${day} ${g.name}`}
								{@const open = opened[id] ?? i === 0}
								<li>
									<button
										type="button"
										aria-expanded={open}
										class="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors outline-none hover:bg-muted/30 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset"
										onclick={() => (opened[id] = !open)}
									>
										<ChevronRight
											class={cn(
												'size-4 shrink-0 text-muted-foreground transition-transform duration-250',
												open && 'rotate-90'
											)}
											aria-hidden="true"
										/>
										<span class="min-w-0 flex-1">
											<span class="block text-[15px] leading-6 font-medium wrap-anywhere">
												{g.name}
											</span>
											<span class="block text-xs text-muted-foreground">{summed(g.entries)}</span>
										</span>
										<span class="shrink-0 text-xs text-muted-foreground tabular-nums">
											{g.entries[0].time}
										</span>
									</button>
									<Fold {open}>
										<ul class="divide-y border-t">
											{#each g.entries as e (e.id)}{@render row(e, true)}{/each}
										</ul>
									</Fold>
								</li>
							{/if}
						{/each}
					{/if}
				</List>
			</Section>
		{/each}
		<div class="flex flex-wrap gap-2">
			<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved above -->
			{#if data.paged}<Button variant="outline" href={to({})}>Back to the latest</Button>{/if}
			{#if data.older}
				<Button variant="outline" href={to({ after: data.older })}>Show older</Button>
			{/if}
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		</div>
	</div>
{:else if what || threadId}
	<Message kind="none" title="Nothing here yet" description="Choose something else above." />
{:else}
	<Message title="Nothing done yet" description={terms.activity.hint} />
{/if}
