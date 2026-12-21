<script lang="ts">
	import { resolve } from '$app/paths';
	import NotebookPen from '@lucide/svelte/icons/notebook-pen';
	import * as NativeSelect from '#lib/components/ui/native-select/index.js';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import KindBadge from '#lib/components/app/KindBadge.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import { humanize } from '#lib/components/app/tones.js';
	import { ENTRY_KINDS } from '#lib/schemas/thread.js';
	import { terms } from '#lib/terms.js';
	import { cn } from '#lib/utils.js';
	import { timeAgo } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const kinds = ['ALL', ...ENTRY_KINDS] as const;
	// keep the project filter when switching kind
	const projectParam = $derived(data.filters.project ? `&project=${data.filters.project}` : '');
</script>

<PageHeader
	title={terms.notes.label}
	description="Every note from every project, newest first. Add notes from inside a project."
/>

<div class="flex flex-wrap items-center justify-between gap-3">
	<nav class="flex flex-wrap gap-1" aria-label="Kind">
		{#each kinds as k (k)}
			{@const active = data.filters.kind === k}
			<a
				href="{resolve('/(app)/notes')}?kind={k}{projectParam}"
				aria-current={active ? 'page' : undefined}
				class={cn(
					'rounded-full px-2.5 py-1 text-xs font-medium capitalize transition',
					active ? 'bg-foreground text-background' : 'text-muted-foreground hover:bg-muted'
				)}
			>
				{humanize(k)}
			</a>
		{/each}
	</nav>
	<form method="GET">
		<input type="hidden" name="kind" value={data.filters.kind} />
		<NativeSelect.Root
			name="project"
			size="sm"
			aria-label="Filter by project"
			onchange={(e: Event & { currentTarget: HTMLSelectElement }) =>
				e.currentTarget.form?.requestSubmit()}
		>
			<NativeSelect.Option value="">All projects</NativeSelect.Option>
			{#each data.projects as p (p.id)}
				<NativeSelect.Option value={p.id} selected={data.filters.project === p.id}>
					{p.title}
				</NativeSelect.Option>
			{/each}
		</NativeSelect.Root>
	</form>
</div>

<ul class="mt-4 grid gap-3">
	{#each data.notes as n (n.id)}
		<li class="rounded-xl border bg-card p-4">
			<div class="mb-2 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
				<KindBadge value={n.kind} />
				{#if n.thread}
					<a
						href={resolve('/(app)/projects/[slug]', { slug: n.thread.slug })}
						class="font-medium hover:text-foreground hover:underline"
					>
						{n.thread.title}
					</a>
				{/if}
				<time datetime={n.createdAt.toISOString()} title={n.createdAt.toLocaleString()}>
					· {timeAgo(n.createdAt)}
				</time>
			</div>
			<p class="text-sm leading-relaxed whitespace-pre-wrap">{n.body}</p>
		</li>
	{:else}
		<li>
			<EmptyState
				icon={NotebookPen}
				title="No notes yet"
				description="Open a project and write down what you learn or find. It all collects here."
			/>
		</li>
	{/each}
</ul>
