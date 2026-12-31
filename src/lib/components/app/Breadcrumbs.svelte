<script lang="ts">
	// The trail in the top bar, worked out from the current route, so it's the same on every page.
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import House from '@lucide/svelte/icons/house';
	import { terms } from '#lib/terms.js';
	import { cn } from '#lib/utils.js';

	type Crumb = { label: string; href?: string };

	const crumbs = $derived.by((): Crumb[] => {
		const id = page.route.id ?? '';
		const d = page.data as {
			thread?: { title: string };
			decision?: { title: string };
			project?: { title: string };
			road?: { title: string };
			tour?: { name: string };
			page?: { article?: { title: string } };
		};
		const projects = { label: terms.projects.label, href: resolve('/(app)/projects') };
		const decisions = { label: terms.decisions.label, href: resolve('/(app)/decisions') };
		const journal = { label: terms.journal.label, href: resolve('/(app)/journal') };
		const settings = { label: 'Settings', href: resolve('/(app)/settings') };
		const topic = {
			reading: 'Reading',
			ai: 'AI assistant',
			reminders: 'Reminders',
			data: 'Your data'
		}[page.url.searchParams.get('section') ?? ''];
		switch (id) {
			case '/(app)/today':
				return [{ label: terms.today.label }];
			case '/(app)/today/week':
				return [
					{ label: terms.today.label, href: resolve('/(app)/today') },
					{ label: 'Look back' }
				];
			case '/(app)/roadmap':
				return [{ label: terms.roadmap.label }];
			case '/(app)/discover':
				return [{ label: terms.explore.label }];
			case '/(app)/roadmap/add':
				return [{ label: terms.roadmap.label, href: resolve('/(app)/roadmap') }, { label: 'Add' }];
			case '/(app)/roadmap/new':
				return [{ label: terms.roadmap.label, href: resolve('/(app)/roadmap') }, { label: 'New' }];
			case '/(app)/roadmap/walk/[id]':
			case '/(app)/roadmap/[id]':
				return [
					{ label: terms.roadmap.label, href: resolve('/(app)/roadmap') },
					{ label: d.road?.title ?? '' }
				];
			case '/(app)/roadmap/[id]/keepsake':
				return [
					{ label: terms.roadmap.label, href: resolve('/(app)/roadmap') },
					{ label: 'Keepsake' }
				];
			case '/(app)/roadmap/[id]/edit':
			case '/(app)/roadmap/edit':
				return [{ label: terms.roadmap.label, href: resolve('/(app)/roadmap') }, { label: 'Edit' }];
			case '/(app)/roadmap/publish':
				return [
					{ label: terms.roadmap.label, href: resolve('/(app)/roadmap') },
					{ label: 'Publish' }
				];
			case '/(app)/guide':
				return [{ label: 'How to use it' }];
			case '/(app)/guide/[use]':
				return [
					{ label: 'How to use it', href: resolve('/(app)/guide') },
					{ label: d.tour?.name ?? '' }
				];
			case '/(app)/journal':
				return [{ label: terms.journal.label }];
			case '/(app)/journal/new':
				return [journal, { label: 'New page' }];
			case '/(app)/journal/[id]':
				return [journal, { label: d.page?.article?.title ?? '' }];
			case '/(app)/journal/[id]/edit':
				return [journal, { label: 'Edit' }];
			case '/(app)/open-loops':
				return [{ label: terms.loops.label }];
			case '/(app)/projects':
				return [{ label: terms.projects.label }];
			case '/(app)/projects/[slug]':
				return [projects, { label: d.thread?.title ?? '' }];
			case '/(app)/decisions':
				return [{ label: terms.decisions.label }];
			case '/(app)/decisions/[id]':
				return [decisions, { label: d.decision?.title ?? '' }];
			case '/(app)/knowledge':
				return [{ label: terms.knowledge.label }];
			case '/(app)/knowledge/ask':
				return [
					{ label: terms.knowledge.label, href: resolve('/(app)/knowledge') },
					{ label: terms.ask.label }
				];
			case '/(app)/import':
				return [{ label: terms.importChat.label }];
			case '/(app)/settings':
				return topic ? [settings, { label: topic }] : [{ label: 'Settings' }];
			case '/(app)/activity':
				return [{ label: terms.activity.label }];
			case '/(app)/shared':
				return [{ label: 'Shared with me' }];
			case '/(app)/shared/[id]':
				return [
					{ label: 'Shared with me', href: resolve('/(app)/shared') },
					{ label: d.project?.title ?? '' }
				];
			case '/(app)/account':
				return [settings, { label: 'Account' }];
			case '/(app)/connections':
				return [settings, { label: 'ChatGPT & Claude' }];
			case '/(app)/developers':
				return [settings, { label: 'API & webhooks' }];
			case '/(app)/dev/ui':
				return [{ label: 'UI kit' }];
			default:
				return [];
		}
	});
</script>

<!-- eslint-disable svelte/no-navigation-without-resolve -- every href is resolved above -->
<nav aria-label="Breadcrumb" class="min-w-0">
	<ol class="flex min-w-0 items-center gap-1 text-sm">
		<li class="flex shrink-0 items-center">
			<a
				href={resolve('/(app)/today')}
				class="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
				aria-label="Home"
				title="Home"
			>
				<House class="size-4" />
			</a>
		</li>
		{#each crumbs as c, i (i)}
			<!-- on phones only the way back: the page says its own name right below -->
			<li
				class={cn(
					'flex min-w-0 items-center gap-1',
					i < crumbs.length - 1 ? 'sm:shrink-0' : i > 0 && 'max-sm:hidden'
				)}
			>
				<ChevronRight class="size-3.5 shrink-0 text-muted-foreground/60" aria-hidden="true" />
				{#if c.href}
					<a
						href={c.href}
						class="truncate rounded-md px-1.5 py-1 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
					>
						{c.label}
					</a>
				{:else}
					<span
						class="truncate px-1.5 py-1 font-medium text-foreground"
						aria-current="page"
						title={c.label}
					>
						{c.label}
					</span>
				{/if}
			</li>
		{/each}
	</ol>
</nav>
