<script lang="ts">
	// What to look up in a project: its reference notes, grouped by tag, and what its
	// roadmap has, by stop (read from the road, and changed there). "side": a short list next to the
	// timeline, groups open on click. "full": the Reference tab, everything in view.
	import { resolve } from '$app/paths';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import ImportIcon from '#lib/components/app/icons/ImportIcon.svelte';
	import Plus from '@lucide/svelte/icons/plus';
	import Message from '#lib/components/app/Message.svelte';
	import Fold from '#lib/components/app/Fold.svelte';
	import List from '#lib/components/app/List.svelte';
	import Section from '#lib/components/app/Section.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import {
		countResources,
		groupReference,
		noteLabel,
		notePreview,
		startOf,
		type StopResources
	} from '#lib/reference.js';
	import { cn } from '#lib/utils.js';
	import NoteDialog from './NoteDialog.svelte';
	import { isHidden } from './undo.svelte.js';

	type Note = { id: string; body: string; createdAt?: Date };
	type Props = {
		notes: Note[];
		/** what's on its roadmap */
		road?: StopResources[];
		/** where the roadmap is shown, to go to a stop's page */
		roadHref?: string;
		threadId: string;
		view?: 'side' | 'full';
		class?: string;
	};
	let {
		notes,
		road = [],
		roadHref = '',
		threadId,
		view = 'side',
		class: className
	}: Props = $props();

	const visible = $derived(notes.filter((n) => !isHidden(n.id)));
	const groups = $derived(groupReference(visible));
	const count = $derived(
		new Set(groups.flatMap((g) => g.notes.map((n) => n.id))).size + countResources(road)
	);
	let expanded = $state<string[]>([]);
	const isOpen = (tag: string) => groups.length + road.length === 1 || expanded.includes(tag);
	const toggle = (tag: string) =>
		(expanded = expanded.includes(tag) ? expanded.filter((t) => t !== tag) : [...expanded, tag]);

	let dialog = $state(false);
	let shown = $state<Note | null>(null);
	let among = $state<Note[]>([]);
	let tag = $state('');
	function show(note: Note | null, group: { tag: string; notes: Note[] } | null = null) {
		shown = note;
		among = group?.notes ?? [];
		tag = group?.tag ?? '';
		dialog = true;
	}
	const name = (t: string) => t || 'other';
</script>

{#snippet head(id: string, label: string, size: number)}
	<button
		type="button"
		class="flex w-full items-center gap-2 px-4 py-2.5 text-left font-medium hover:bg-muted/30"
		aria-expanded={isOpen(id)}
		onclick={() => toggle(id)}
	>
		<ChevronRight
			class={cn(
				'size-4 shrink-0 text-muted-foreground transition-transform duration-250',
				isOpen(id) && 'rotate-90'
			)}
		/>
		<span class="min-w-0 flex-1 truncate first-letter:uppercase">{label}</span>
		<span class="text-xs font-normal text-muted-foreground tabular-nums">{size}</span>
	</button>
{/snippet}

{#if view === 'side'}
	<Section title="Reference" {count} class={cn('content-start', className)}>
		{#snippet action()}
			<Button variant="ghost" size="sm" class="text-muted-foreground" onclick={() => show(null)}>
				<Plus /> Add
			</Button>
		{/snippet}
		{#if groups.length || road.length}
			<List label="Reference">
				{#each groups as g (g.tag)}
					<li class="text-sm">
						{@render head(g.tag, name(g.tag), g.notes.length)}
						<Fold open={isOpen(g.tag)}>
							<ul class="pb-2">
								{#each g.notes as n (n.id)}
									<li>
										<button
											type="button"
											class="block w-full truncate py-1.5 pr-4 pl-10 text-left text-muted-foreground hover:text-foreground hover:underline"
											onclick={() => show(n, g)}
										>
											{noteLabel(n.body)}
										</button>
									</li>
								{/each}
							</ul>
						</Fold>
					</li>
				{/each}
				<!-- eslint-disable svelte/no-navigation-without-resolve -- other sites, and a resolved path -->
				{#each road as s (s.id)}
					<li class="text-sm">
						{@render head(s.id, s.name, s.links.length + Number(s.page))}
						<Fold open={isOpen(s.id)}>
							<ul class="pb-2">
								{#if s.page}
									<li>
										<a
											href="{roadHref}&stop={s.id}"
											class="block truncate py-1.5 pr-4 pl-10 text-muted-foreground hover:text-foreground hover:underline"
										>
											Its page on the roadmap
										</a>
									</li>
								{/if}
								{#each s.links as l (l.href)}
									<li>
										<a
											href={l.href}
											target="_blank"
											rel="noopener noreferrer nofollow"
											title="{l.label} · {l.host}"
											class="block truncate py-1.5 pr-4 pl-10 text-muted-foreground hover:text-foreground hover:underline"
										>
											{l.label}
										</a>
									</li>
								{/each}
							</ul>
						</Fold>
					</li>
				{/each}
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</List>
		{:else}
			<Message size="sm" title="Links, methods and facts to look up again." />
		{/if}
	</Section>
{:else}
	<div class={className}>
		<div class="mb-6 flex flex-wrap items-center gap-x-4 gap-y-3">
			<p class="min-w-0 flex-1 basis-72 text-sm text-muted-foreground">
				Every note in this project with a title or a <span class="font-mono">+tag</span>, however
				you wrote it. Tag one <span class="font-mono">+template</span> and new notes here start with
				its text.
				{#if road.length}What’s on the roadmap is here too, and is changed there.{/if}
			</p>
			<div class="flex gap-2">
				<Button variant="outline" href="{resolve('/(app)/import')}?project={threadId}">
					<ImportIcon /> From an AI chat
				</Button>
				<Button onclick={() => show(null)}><Plus /> New note</Button>
			</div>
		</div>
		{#if groups.length}
			<!-- columns, so a long group doesn't leave a hole beside a short one -->
			<div class="gap-8 lg:columns-2 2xl:columns-3">
				{#each groups as g (g.tag)}
					<section class="mb-8 break-inside-avoid" aria-label={name(g.tag)}>
						<h2 class="mb-2 flex items-center gap-1 text-sm font-semibold">
							<span class="first-letter:uppercase">{name(g.tag)}</span>
							<span class="ml-1 font-normal text-muted-foreground tabular-nums">
								{g.notes.length}
							</span>
							<Button
								variant="ghost"
								size="icon-xs"
								class="ml-auto text-muted-foreground"
								aria-label="New note in {name(g.tag)}"
								title="New note here"
								onclick={() => show(null, g)}
							>
								<Plus />
							</Button>
						</h2>
						<List label={name(g.tag)}>
							{#each g.notes as n (n.id)}
								{@const preview = notePreview(n.body)}
								<li>
									<button
										type="button"
										class="block w-full px-4 py-3 text-left hover:bg-muted/30"
										onclick={() => show(n, g)}
									>
										<span class="block truncate text-[15px] font-medium">{noteLabel(n.body)}</span>
										{#if preview}
											<span class="mt-0.5 line-clamp-2 text-sm text-muted-foreground">
												{preview}
											</span>
										{/if}
									</button>
								</li>
							{/each}
						</List>
					</section>
				{/each}
			</div>
		{/if}
		{#if road.length}
			<!-- eslint-disable svelte/no-navigation-without-resolve -- other sites, and a resolved path -->
			<h2 class={cn('mb-5 text-base font-semibold', groups.length && 'mt-6')}>On the roadmap</h2>
			<div class="gap-8 lg:columns-2 2xl:columns-3">
				{#each road as s (s.id)}
					<section class="mb-8 break-inside-avoid" aria-label={s.name}>
						<h3 class="mb-2 flex min-h-7 items-center gap-1 text-sm font-semibold">
							{s.name}
							<span class="ml-1 font-normal text-muted-foreground tabular-nums">
								{s.links.length + Number(s.page)}
							</span>
						</h3>
						<List label={s.name}>
							{#if s.page}
								<li>
									<a
										href="{roadHref}&stop={s.id}"
										class="flex items-center gap-2 px-4 py-3 text-[15px] font-medium hover:bg-muted/30"
									>
										<BookOpen class="size-4 shrink-0 text-muted-foreground" /> Its page on the roadmap
									</a>
								</li>
							{/if}
							{#each s.links as l (l.href)}
								<li>
									<a
										href={l.href}
										target="_blank"
										rel="noopener noreferrer nofollow"
										class="block px-4 py-3 hover:bg-muted/30"
									>
										<span class="block truncate text-[15px] font-medium">{l.label}</span>
										<span class="mt-0.5 block truncate text-sm text-muted-foreground">
											{l.host}
										</span>
									</a>
								</li>
							{/each}
						</List>
					</section>
				{/each}
			</div>
			<!-- eslint-enable svelte/no-navigation-without-resolve -->
		{:else if !groups.length}
			<Message
				title="Nothing to look up yet"
				description="Links, methods, checklists, facts: anything you'll want to find again."
			/>
		{/if}
	</div>
{/if}

<NoteDialog
	bind:open={dialog}
	note={shown}
	{among}
	onshow={(n: Note) => {
		shown = n;
	}}
	{threadId}
	{tag}
	start={startOf(visible)}
	tags={groups.map((g) => g.tag).filter(Boolean)}
/>
