<script lang="ts">
	import Sparkles from '@lucide/svelte/icons/sparkles';
	// ⌘K: find anything you've written, go anywhere, or run an action. Pages and
	// projects match at once; notes, open loops and decisions follow as you type.
	import { tick } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { toggleMode } from 'mode-watcher';
	import { Command as CommandPrimitive } from 'bits-ui';
	import Circle from '@lucide/svelte/icons/circle';
	import ActivityIcon from '#lib/components/app/icons/ActivityIcon.svelte';
	import CalendarCheck from '@lucide/svelte/icons/calendar-check';
	import ExploreIcon from '#lib/components/app/icons/ExploreIcon.svelte';
	import LoopsIcon from '#lib/components/app/icons/LoopsIcon.svelte';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import HelpIcon from '#lib/components/app/icons/HelpIcon.svelte';
	import Plug from '@lucide/svelte/icons/plug';
	import Code from '@lucide/svelte/icons/code';
	import CornerDownLeft from '@lucide/svelte/icons/corner-down-left';
	import FileText from '@lucide/svelte/icons/file-text';
	import Keyboard from '@lucide/svelte/icons/keyboard';
	import RoadmapIcon from '#lib/components/app/icons/RoadmapIcon.svelte';
	import ProjectsIcon from '#lib/components/app/icons/ProjectsIcon.svelte';
	import KnowledgeIcon from '#lib/components/app/icons/KnowledgeIcon.svelte';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import ImportIcon from '#lib/components/app/icons/ImportIcon.svelte';
	import MoonStar from '@lucide/svelte/icons/moon-star';
	import PenLine from '@lucide/svelte/icons/pen-line';
	import JournalIcon from '#lib/components/app/icons/JournalIcon.svelte';
	import DecisionIcon from '#lib/components/app/icons/DecisionIcon.svelte';
	import Search from '@lucide/svelte/icons/search';
	import SettingsIcon from '#lib/components/app/icons/SettingsIcon.svelte';
	import UserRound from '@lucide/svelte/icons/user-round';
	import StickyNote from '@lucide/svelte/icons/sticky-note';
	import TodayIcon from '#lib/components/app/icons/TodayIcon.svelte';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Command from '#lib/components/ui/command/index.js';
	import { Kbd } from '#lib/components/ui/kbd/index.js';
	import { noteLabel } from '#lib/reference.js';
	import { terms } from '#lib/terms.js';
	import { matchLine } from '#lib/utils/match-line.js';
	import type { Hit } from '#lib/server/repositories/search.js';
	import Highlight from './Highlight.svelte';
	import { recent } from './recent.svelte.js';
	import { startTour } from '#lib/components/tour/guided.svelte.js';
	import { ui } from './ui-state.svelte.js';

	type Entry = {
		label: string;
		icon: typeof TodayIcon;
		keys?: string;
		also?: string;
		run: () => unknown;
	};

	let search = $state('');
	const q = $derived(search.trim());
	const projects = $derived(
		(page.data.projects ?? []) as { id: string; title: string; slug: string }[]
	);
	const projectHref = (slug: string) => resolve('/(app)/projects/[slug]', { slug });

	// every href here is built with resolve()
	// eslint-disable-next-line svelte/no-navigation-without-resolve
	const to = (href: string) => () => goto(href);

	const pages: Entry[] = [
		{ label: terms.today.label, icon: TodayIcon, keys: 'G T', run: to(resolve('/(app)/today')) },
		{
			label: 'Look back at the week',
			icon: CalendarCheck,
			also: 'done review weekly summary',
			run: to(resolve('/(app)/today/week'))
		},
		{
			label: 'Explore roadmaps',
			icon: ExploreIcon,
			keys: 'G E',
			also: 'published community find others',
			run: to(resolve('/(app)/discover'))
		},
		{
			label: terms.roadmap.label,
			icon: RoadmapIcon,
			keys: 'G R',
			also: 'plan map progress',
			run: to(resolve('/(app)/roadmap'))
		},
		{
			label: terms.journal.label,
			icon: JournalIcon,
			keys: 'G J',
			also: 'write story share picture post points',
			run: to(resolve('/(app)/journal'))
		},
		{
			label: terms.loops.label,
			icon: LoopsIcon,
			keys: 'G O',
			also: 'questions to-dos tasks',
			run: to(resolve('/(app)/open-loops'))
		},
		{
			label: terms.projects.label,
			icon: ProjectsIcon,
			keys: 'G P',
			run: to(resolve('/(app)/projects'))
		},
		{
			label: terms.decisions.label,
			icon: DecisionIcon,
			keys: 'G D',
			run: to(resolve('/(app)/decisions'))
		},
		{
			label: terms.knowledge.label,
			icon: KnowledgeIcon,
			keys: 'G K',
			also: 'notes tags search',
			run: to(resolve('/(app)/knowledge'))
		},
		{
			label: 'Ask your notes, or anything',
			icon: Sparkles,
			keys: 'G A',
			also: 'ai chat chatbot assistant knowledge',
			run: to(resolve('/(app)/knowledge/ask'))
		},
		{
			label: terms.importChat.label,
			icon: ImportIcon,
			keys: 'G I',
			also: 'conversations chatgpt claude gemini paste',
			run: to(resolve('/(app)/import'))
		},
		{
			label: terms.activity.label,
			icon: ActivityIcon,
			also: 'log history what i did deleted',
			run: to(resolve('/(app)/activity'))
		},
		{
			label: 'Settings',
			icon: SettingsIcon,
			keys: 'G S',
			also: 'ai key reminders export import data',
			run: to(resolve('/(app)/settings'))
		},
		{
			label: 'Account',
			icon: UserRound,
			also: 'password email',
			run: to(resolve('/(app)/account'))
		},
		{
			label: 'ChatGPT & Claude',
			icon: Plug,
			also: 'connect plugin connector mcp',
			run: to(resolve('/(app)/connections'))
		},
		{ label: 'API & webhooks', icon: Code, also: 'token', run: to(resolve('/(app)/developers')) }
	];

	// the writing box is on Today and on projects; from elsewhere, go to Today for it
	async function write() {
		const box = () =>
			document.querySelector<HTMLElement>(
				'main [role=textbox][aria-label="Capture a note, to-do or question"]'
			);
		if (!box()) await goto(resolve('/(app)/today'));
		setTimeout(() => box()?.focus(), 250); // once the popup has given the focus back
	}
	const actions: Entry[] = [
		{ label: 'Write something', icon: PenLine, keys: 'C', also: 'note new capture', run: write },
		{
			label: 'Sticky notes',
			icon: StickyNote,
			keys: '⌘ J',
			run: () => (ui.notes = true)
		},
		{ label: 'Record a decision', icon: DecisionIcon, run: () => (ui.deciding = true) },
		{
			// typing /tour finds it too
			label: 'Show me around',
			icon: HelpIcon,
			keys: '/tour',
			also: '/tour take the tour intro help',
			run: () => startTour()
		},
		{
			label: 'How to use it',
			icon: BookOpen,
			also: '/help guide ideas examples what for',
			run: to(resolve('/(app)/guide'))
		},
		{ label: 'Switch light / dark', icon: MoonStar, also: 'theme mode', run: toggleMode },
		{ label: 'Keyboard shortcuts', icon: Keyboard, keys: '?', run: () => (ui.shortcuts = true) }
	];

	// a renamed or deleted project has a new address (or none): leave it out
	const recents = $derived(
		recent.items
			.filter((r) => r.kind !== 'project' || projects.some((p) => r.href === projectHref(p.slug)))
			.slice(0, 4)
	);

	const matches = (text: string) =>
		q
			.toLowerCase()
			.split(/\s+/)
			.every((w) => text.toLowerCase().includes(w));
	const commands = $derived(
		[...pages, ...actions].filter((e) => matches(`${e.label} ${e.also ?? ''}`)).slice(0, 5)
	);
	const foundProjects = $derived(projects.filter((p) => matches(p.title)).slice(0, 5));

	// ---- what you've written, from the server
	let hits = $state.raw<Hit[]>([]);
	let answered = $state(''); // the search `hits` belongs to
	const looking = $derived(q.length >= 2 && answered !== q);
	$effect(() => {
		const asked = q;
		if (asked.length < 2) {
			hits = [];
			answered = '';
			return;
		}
		const stop = new AbortController();
		const ask = async () => {
			try {
				const res = await fetch(`${resolve('/(app)/search')}?q=${encodeURIComponent(asked)}`, {
					signal: stop.signal
				});
				hits = res.ok ? ((await res.json()) as { hits: Hit[] }).hits : [];
				answered = asked;
			} catch {
				// a newer search took over, or offline: the full search is still offered
				if (!stop.signal.aborted) answered = asked;
			}
		};
		const timer = setTimeout(() => void ask(), 140);
		return () => {
			clearTimeout(timer);
			stop.abort();
		};
	});
	const groups = $derived(
		(
			[
				['On your roadmaps', ['road']],
				['Notes', ['note']],
				['To-dos and questions', ['todo', 'question']],
				['Decisions', ['decision']]
			] as [string, Hit['kind'][]][]
		)
			.map(([title, kinds]) => ({
				title,
				hits: hits.filter((h) => kinds.includes(h.kind)).slice(0, 5)
			}))
			.filter((g) => g.hits.length)
	);
	const hitIcon = {
		note: FileText,
		todo: Circle,
		question: HelpIcon,
		decision: DecisionIcon,
		road: RoadmapIcon
	};

	/** The line of a note the match is in, if it isn't already in its title. */
	function lineOf(h: Hit) {
		if (h.road) return h.road.line;
		if (h.kind !== 'note' || noteLabel(h.text).toLowerCase().includes(q.toLowerCase())) return '';
		return matchLine(h.text, q);
	}

	// Enter opens the best match: the first row, again each time the results change
	let selected = $state('');
	let list = $state<HTMLElement | null>(null);
	$effect(() => {
		void [q, hits, ui.palette];
		void tick().then(() => {
			const first = list?.querySelector<HTMLElement>('[data-slot=command-item]');
			selected = first?.dataset.value ?? '';
			list?.scrollTo({ top: 0 });
		});
	});

	// opened again while still closing, the popup doesn't take the cursor by itself
	let input = $state<HTMLElement | null>(null);
	$effect(() => {
		if (!ui.palette || !input) return;
		const frame = requestAnimationFrame(() => input?.focus());
		return () => cancelAnimationFrame(frame);
	});

	const everything = $derived(`${resolve('/(app)/knowledge')}?q=${encodeURIComponent(q)}`);
	function openHit(h: Hit) {
		if (h.kind === 'note') {
			ui.note = { id: h.id, body: h.text };
			ui.noteOpen = true;
		} else if (h.road)
			return h.road.along
				? goto(resolve('/(app)/roadmap/walk/[id]', { id: h.road.id }))
				: to(`${resolve('/(app)/roadmap/[id]', { id: h.road.id })}?stop=${h.id}`)();
		else if (h.kind === 'decision') return goto(resolve('/(app)/decisions/[id]', { id: h.id }));
		else if (h.closed) return to(everything)();
		else if (h.project) return to(`${projectHref(h.project.slug)}?view=loops`)();
		else return goto(resolve('/(app)/open-loops'));
	}

	$effect(() => {
		if (!ui.palette) search = '';
	});
	function run(fn: () => unknown) {
		ui.palette = false;
		void fn();
	}
</script>

{#snippet entry(e: Entry, group: string)}
	<Command.Item value="{group} {e.label}" onSelect={() => run(e.run)} class="h-10 gap-3 px-3">
		<e.icon class="text-muted-foreground" />
		{e.label}
		{#if e.keys}
			<Command.Shortcut class="flex gap-1 tracking-normal">
				{#each e.keys.split(' ') as key (key)}<Kbd>{key}</Kbd>{/each}
			</Command.Shortcut>
		{/if}
	</Command.Item>
{/snippet}

{#snippet project(p: { title: string; slug: string }, group: string)}
	<Command.Item
		value="{group} {p.slug}"
		onSelect={() => run(to(projectHref(p.slug)))}
		class="h-10 gap-3 px-3"
	>
		<ProjectsIcon class="text-muted-foreground" />
		<span class="truncate"><Highlight text={p.title} {q} /></span>
	</Command.Item>
{/snippet}

<Dialog.Root bind:open={ui.palette}>
	<Dialog.Content
		size="lg"
		showCloseButton={false}
		class="gap-0 overflow-hidden p-0 pb-0 max-sm:h-[85dvh] sm:top-[12vh] sm:translate-y-0 sm:pb-0"
	>
		<Dialog.Title class="sr-only">Command palette</Dialog.Title>
		<Dialog.Description class="sr-only">
			Search what you've written, go to a page or run an action
		</Dialog.Description>
		<Command.Root
			class="min-h-0 flex-1 bg-transparent p-0"
			shouldFilter={false}
			loop
			bind:value={selected}
		>
			<div class="flex shrink-0 items-center gap-3 border-b px-5">
				{#if looking}
					<LoaderCircle class="size-5 shrink-0 animate-spin text-muted-foreground" />
				{:else}
					<Search class="size-5 shrink-0 text-muted-foreground" />
				{/if}
				<CommandPrimitive.Input
					bind:ref={input}
					bind:value={search}
					placeholder="Search your notes, projects and pages"
					class="h-14 w-full bg-transparent text-base outline-none placeholder:text-muted-foreground"
				/>
			</div>
			<Command.List
				bind:ref={list}
				class="max-h-none min-h-0 flex-1 p-2 sm:h-[min(56vh,27rem)] sm:flex-none"
			>
				{#if !q}
					{#if recents.length}
						<Command.Group heading="Recent">
							{#each recents as r (r.href)}
								<Command.Item
									value="recent {r.href}"
									onSelect={() => run(to(r.href))}
									class="h-10 gap-3 px-3"
								>
									{#if r.kind === 'project'}<ProjectsIcon
											class="text-muted-foreground"
										/>{:else}<DecisionIcon class="text-muted-foreground" />{/if}
									<span class="truncate">{r.label}</span>
								</Command.Item>
							{/each}
						</Command.Group>
					{/if}
					<Command.Group heading="Actions">
						{#each actions as e (e.label)}{@render entry(e, 'do')}{/each}
					</Command.Group>
					<Command.Group heading="Go to">
						{#each pages as e (e.label)}{@render entry(e, 'go')}{/each}
					</Command.Group>
				{:else}
					{#if foundProjects.length}
						<Command.Group heading={terms.projects.label}>
							{#each foundProjects as p (p.id)}{@render project(p, 'project')}{/each}
						</Command.Group>
					{/if}
					{#if commands.length}
						<Command.Group heading="Go to and do">
							{#each commands as e (e.label)}{@render entry(e, 'command')}{/each}
						</Command.Group>
					{/if}
					{#each groups as g (g.title)}
						<Command.Group heading={g.title}>
							{#each g.hits as h (h.id)}
								{@const Icon = hitIcon[h.kind]}
								{@const line = lineOf(h)}
								<Command.Item
									value="hit {h.id}"
									onSelect={() => run(() => openHit(h))}
									class="min-h-10 gap-3 px-3 py-2"
								>
									<Icon class="text-muted-foreground" />
									<span class="min-w-0 flex-1">
										<span
											class="block truncate {h.closed ? 'text-muted-foreground line-through' : ''}"
										>
											<Highlight text={noteLabel(h.text)} {q} />
										</span>
										{#if line}
											<span class="block truncate text-xs text-muted-foreground">
												<Highlight text={line} {q} />
											</span>
										{/if}
									</span>
									{#if h.project}
										<Command.Shortcut class="max-w-44 truncate tracking-normal max-sm:hidden">
											{h.project.title}
										</Command.Shortcut>
									{/if}
								</Command.Item>
							{/each}
						</Command.Group>
					{/each}
					<Command.Group heading="More">
						<Command.Item
							value="search everything"
							onSelect={() => run(to(everything))}
							class="h-10 gap-3 px-3"
						>
							<Search class="text-muted-foreground" />
							<span class="truncate">
								{!looking && !groups.length && !foundProjects.length && !commands.length
									? 'No match here. Search replies and steps too for'
									: 'See every result for'} “{q}”
							</span>
						</Command.Item>
					</Command.Group>
				{/if}
			</Command.List>
			<div
				class="flex h-11 shrink-0 items-center gap-4 border-t bg-muted/40 px-5 text-xs text-muted-foreground max-sm:hidden"
			>
				<span class="flex items-center gap-1.5"><Kbd>↑</Kbd><Kbd>↓</Kbd> move</span>
				<span class="flex items-center gap-1.5">
					<Kbd><CornerDownLeft class="size-3" /></Kbd> open
				</span>
				<span class="ml-auto flex items-center gap-1.5"><Kbd>Esc</Kbd> close</span>
			</div>
		</Command.Root>
	</Dialog.Content>
</Dialog.Root>
