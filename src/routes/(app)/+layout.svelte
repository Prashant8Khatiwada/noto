<script lang="ts">
	import SharedIcon from '#lib/components/app/icons/SharedIcon.svelte';
	import Notifier from '#lib/components/app/Notifier.svelte';
	import Pin from '@lucide/svelte/icons/pin';
	import { afterNavigate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import TodayIcon from '#lib/components/app/icons/TodayIcon.svelte';
	import ActivityIcon from '#lib/components/app/icons/ActivityIcon.svelte';
	import ExploreIcon from '#lib/components/app/icons/ExploreIcon.svelte';
	import RoadmapIcon from '#lib/components/app/icons/RoadmapIcon.svelte';
	import JournalIcon from '#lib/components/app/icons/JournalIcon.svelte';
	import ProjectsIcon from '#lib/components/app/icons/ProjectsIcon.svelte';
	import LoopsIcon from '#lib/components/app/icons/LoopsIcon.svelte';
	import DecisionIcon from '#lib/components/app/icons/DecisionIcon.svelte';
	import KnowledgeIcon from '#lib/components/app/icons/KnowledgeIcon.svelte';
	import ImportIcon from '#lib/components/app/icons/ImportIcon.svelte';
	import HelpIcon from '#lib/components/app/icons/HelpIcon.svelte';
	import StickyNote from '@lucide/svelte/icons/sticky-note';
	import SettingsIcon from '#lib/components/app/icons/SettingsIcon.svelte';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Menu from '@lucide/svelte/icons/menu';
	import Search from '@lucide/svelte/icons/search';
	import Breadcrumbs from '#lib/components/app/Breadcrumbs.svelte';
	import CommandPalette from '#lib/components/app/CommandPalette.svelte';
	import Shortcuts from '#lib/components/app/Shortcuts.svelte';
	import DecisionDialog from '#lib/components/items/DecisionDialog.svelte';
	import { Kbd } from '#lib/components/ui/kbd/index.js';
	import { recent } from '#lib/components/app/recent.svelte.js';
	import GuidedTour from '#lib/components/tour/GuidedTour.svelte';
	import { ui } from '#lib/components/app/ui-state.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import NoteDialog from '#lib/components/items/NoteDialog.svelte';
	import { drop } from '#lib/components/items/sticky.svelte.js';
	import StickyNotes from '#lib/components/items/StickyNotes.svelte';
	import AttachDialog from '#lib/components/reading/AttachDialog.svelte';
	import QuizDialog from '#lib/components/quiz/QuizDialog.svelte';
	import Moment from '#lib/components/streak/Moment.svelte';
	import StandingMenu from '#lib/components/streak/StandingMenu.svelte';
	import ThemeToggle from '#lib/components/app/ThemeToggle.svelte';
	import Logo from '#lib/components/app/Logo.svelte';
	import { terms } from '#lib/terms.js';
	import { cn } from '#lib/utils.js';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	const nav = $derived([
		{ route: '/(app)/today', match: '/today', label: terms.today.label, icon: TodayIcon, count: 0 },
		{
			route: '/(app)/import',
			match: '/import',
			label: terms.importChat.label,
			icon: ImportIcon,
			count: 0
		},
		{
			route: '/(app)/roadmap',
			match: '/roadmap',
			label: terms.roadmap.label,
			icon: RoadmapIcon,
			count: 0
		},
		{
			route: '/(app)/journal',
			match: '/journal',
			label: terms.journal.label,
			icon: JournalIcon,
			count: 0
		},
		{
			route: '/(app)/open-loops',
			match: '/open-loops',
			label: terms.loops.label,
			icon: LoopsIcon,
			count: data.counts.open
		},
		{
			route: '/(app)/projects',
			match: '/projects',
			label: terms.projects.label,
			icon: ProjectsIcon,
			count: 0
		},
		{
			route: '/(app)/decisions',
			match: '/decisions',
			label: terms.decisions.label,
			icon: DecisionIcon,
			count: data.counts.decisionsDue
		},
		{
			route: '/(app)/knowledge',
			match: '/knowledge',
			label: terms.knowledge.label,
			icon: KnowledgeIcon,
			count: 0
		},
		// only once something has been shared with you
		...(data.counts.shared
			? [
					{
						route: '/(app)/shared',
						match: '/shared',
						label: 'Shared with me',
						icon: SharedIcon,
						count: 0
					} as const
				]
			: [])
	] as const);

	// what others made, and help: apart from one's own things above
	const more = [
		{
			route: '/(app)/discover',
			match: '/discover',
			label: terms.explore.label,
			icon: ExploreIcon,
			count: 0
		},
		{
			route: '/(app)/activity',
			match: '/activity',
			label: terms.activity.label,
			icon: ActivityIcon,
			count: 0
		},
		{ route: '/(app)/guide', match: '/guide', label: 'How to use it', icon: HelpIcon, count: 0 },
		{
			route: '/(app)/settings',
			match: ['/settings', '/account', '/developers', '/connections'],
			label: 'Settings',
			icon: SettingsIcon,
			count: 0
		}
	] as const;

	const pinned = $derived(data.projects.filter((p) => p.pinned).slice(0, 8));

	// On a project page, captured lines go into that project unless they say otherwise
	const initial = $derived((data.user.name ?? data.user.email).charAt(0).toUpperCase());

	let menuOpen = $state(false);
	afterNavigate(() => {
		menuOpen = false;
		// remember projects and decisions for "Recent" in the command palette
		const d = page.data as { thread?: { title: string }; decision?: { title: string } };
		if (page.route.id === '/(app)/projects/[slug]' && d.thread)
			recent.add({ href: page.url.pathname, label: d.thread.title, kind: 'project' });
		if (page.route.id === '/(app)/decisions/[id]' && d.decision)
			recent.add({ href: page.url.pathname, label: d.decision.title, kind: 'decision' });
	});
	const currentProjectId = $derived((page.data as { thread?: { id: string } }).thread?.id ?? null);
</script>

{#snippet logo()}
	<a href={resolve('/(app)/today')} class="flex items-center gap-2.5">
		<Logo name />
	</a>
{/snippet}

{#snippet notes()}
	<Button
		variant="outline"
		size="sm"
		class={cn('gap-2', ui.notes && 'bg-muted')}
		aria-label="Sticky notes"
		aria-expanded={ui.notes}
		title="Sticky notes (⌘J)"
		data-tour="notes"
		onclick={() => (ui.notes = !ui.notes)}
	>
		<StickyNote class="size-4 text-muted-foreground" />
		<span class="hidden sm:inline">Notes</span>
		{#if data.stickyNotes.length}
			<span class="text-xs font-normal text-muted-foreground tabular-nums">
				{data.stickyNotes.length}
			</span>
		{/if}
	</Button>
{/snippet}

{#snippet place(item: (typeof nav)[number] | (typeof more)[number])}
	{@const active = [item.match].flat().some((m) => page.url.pathname.startsWith(m))}
	<a
		href={resolve(item.route)}
		aria-current={active ? 'page' : undefined}
		data-note-drop={item.route === '/(app)/open-loops' ? 'todo' : undefined}
		class={cn(
			item.route === '/(app)/open-loops' &&
				drop.over?.dataset.noteDrop === 'todo' &&
				'ring-2 ring-primary',
			'group flex items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors',
			active
				? 'bg-sidebar-accent text-sidebar-accent-foreground shadow-sm ring-1 ring-sidebar-border'
				: 'text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground'
		)}
	>
		<item.icon
			class={cn(
				'size-5 transition-colors',
				active ? 'text-primary' : 'text-muted-foreground group-hover:text-sidebar-accent-foreground'
			)}
		/>
		<span class="flex-1">{item.label}</span>
		{#if item.count}
			<span
				class="min-w-5 rounded-full bg-primary/10 px-1.5 text-center text-[11px] font-semibold text-primary tabular-nums"
			>
				{item.count}
			</span>
		{/if}
	</a>
{/snippet}

{#snippet sidebar()}
	<div class="px-2">{@render logo()}</div>

	<nav class="mt-6 grid gap-0.5" aria-label="Main">
		{#each nav as item (item.route)}
			{@render place(item)}
		{/each}
	</nav>

	{#if pinned.length}
		<nav class="mt-6 grid gap-0.5" aria-labelledby="pinned-title">
			<h2
				id="pinned-title"
				class="px-2.5 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase"
			>
				Pinned
			</h2>
			{#each pinned as p (p.id)}
				{@const href = resolve('/(app)/projects/[slug]', { slug: p.slug })}
				{@const active = page.url.pathname === href}
				<a
					{href}
					aria-current={active ? 'page' : undefined}
					data-note-drop={p.id}
					data-note-drop-name={p.title}
					class={cn(
						drop.over?.dataset.noteDrop === p.id && 'ring-2 ring-primary',
						'flex min-w-0 items-center gap-3 rounded-lg px-2.5 py-1.5 text-sm transition-colors',
						active
							? 'bg-sidebar-accent font-medium text-sidebar-accent-foreground'
							: 'text-sidebar-foreground/75 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground'
					)}
				>
					<Pin class="mx-0.5 size-4 shrink-0 text-muted-foreground" />
					<span class="truncate">{p.title}</span>
				</a>
			{/each}
		</nav>
	{/if}

	<div class="mt-auto flex min-w-0 flex-col gap-1 pt-4">
		<nav class="mb-2 grid gap-0.5" aria-label="More">
			{#each more as item (item.route)}{@render place(item)}{/each}
		</nav>

		<div class="flex min-w-0 items-center gap-1 border-t border-sidebar-border pt-3">
			<!-- who you are, not a menu: everything to set is under Settings, right above -->
			<div class="flex min-w-0 flex-1 items-center gap-2.5 p-1.5" title={data.user.email}>
				<span
					class="grid size-8 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-semibold text-primary"
				>
					{initial}
				</span>
				<span class="min-w-0 flex-1">
					{#if data.user.name}<span class="block truncate text-sm font-medium">
							{data.user.name}
						</span>{/if}
					<span class="block truncate text-xs text-muted-foreground">{data.user.email}</span>
				</span>
			</div>
			<ThemeToggle />
			<form method="POST" action={resolve('/logout')}>
				<Button type="submit" variant="ghost" size="icon-sm" aria-label="Log out" title="Log out">
					<LogOut />
				</Button>
			</form>
		</div>
	</div>
{/snippet}

<div class="min-h-screen md:flex">
	<!-- Desktop sidebar -->
	<aside
		class="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-3 py-5 text-sidebar-foreground md:flex"
	>
		{@render sidebar()}
	</aside>

	<Dialog.Root bind:open={menuOpen}>
		<Dialog.Content variant="drawer" class="bg-sidebar px-3 py-5 text-sidebar-foreground md:hidden">
			<Dialog.Title class="sr-only">Menu</Dialog.Title>
			{@render sidebar()}
		</Dialog.Content>
	</Dialog.Root>

	<div class="flex min-w-0 flex-1 flex-col">
		<!-- one top bar on every page: where you are on the left, tools on the right -->
		<header
			class="sticky top-0 z-30 flex h-14 items-center gap-2 border-b bg-background/85 px-3 backdrop-blur sm:px-6 lg:px-10"
		>
			<Button
				variant="ghost"
				size="icon-sm"
				class="md:hidden"
				aria-label="Open menu"
				onclick={() => (menuOpen = true)}
			>
				<Menu />
			</Button>
			<Breadcrumbs />
			<div class="ml-auto flex shrink-0 items-center gap-1.5">
				<Button
					variant="outline"
					size="sm"
					class="text-muted-foreground lg:w-56 lg:justify-start"
					aria-label="Search and commands"
					title="Search and commands (⌘K)"
					data-tour="search"
					onclick={() => (ui.palette = true)}
				>
					<Search />
					<span class="hidden lg:inline">Search or jump to…</span>
					<Kbd class="ml-auto hidden lg:inline-flex">⌘K</Kbd>
				</Button>
				<StandingMenu standing={data.standing} />
				{@render notes()}
			</div>
		</header>
		<main class="min-w-0 flex-1 px-4 pt-8 pb-16 sm:px-6 lg:px-10 lg:pt-10">
			{@render children()}
		</main>
	</div>

	<StickyNotes notes={data.stickyNotes} projects={data.projects} />
</div>

<!-- a note opened from the search box -->
<NoteDialog bind:open={ui.noteOpen} note={ui.note} />
<AttachDialog />
<QuizDialog />
<Notifier hour={data.reminderHour} />
<Moment standing={data.standing} />
<CommandPalette />
<Shortcuts />
<GuidedTour />
{#if ui.deciding}
	<DecisionDialog
		bind:open={ui.deciding}
		threadId={currentProjectId}
		chooseProject={!currentProjectId}
	/>
{/if}

<!-- Submitted from the account menu; logout must be a POST -->
