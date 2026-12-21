<script lang="ts">
	import { resolve } from '$app/paths';
	import Plus from '@lucide/svelte/icons/plus';
	import Layers from '@lucide/svelte/icons/layers';
	import CornerDownRight from '@lucide/svelte/icons/corner-down-right';
	import { createThreadSchema } from '#lib/schemas/thread.js';
	import Badge from '#lib/components/ui/Badge.svelte';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
	import SubmitButton from '#lib/components/ui/SubmitButton.svelte';
	import { humanize } from '#lib/components/ui/tones.js';
	import { timeAgo } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// Single source of truth: the same list the server validates against
	const kinds = createThreadSchema.shape.kind.options;
	const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
</script>

<PageHeader title="Threads" description="Everything you're working on, most recent first." />

<Form action="?/create" class="card mb-8 flex flex-col gap-2 p-3 sm:flex-row">
	<input
		name="title"
		placeholder="Start a new thread, e.g. Learning SvelteKit"
		required
		aria-label="Thread title"
		value={form?.values?.title ?? ''}
		class="input flex-1"
	/>
	<select name="kind" class="input sm:w-36" aria-label="Kind">
		{#each kinds as k (k)}<option value={k}>{humanize(k)}</option>{/each}
	</select>
	<SubmitButton><Plus class="size-4" /> Create</SubmitButton>
	{#if form?.errors?.title}<p class="text-sm text-red-600">{form.errors.title[0]}</p>{/if}
</Form>

{#if data.threads.length === 0}
	<EmptyState icon={Layers} title="No threads yet. Create your first one above.">
		A thread holds your notes, open questions and decisions for one thing you're working on.
	</EmptyState>
{:else}
	<ul class="grid gap-3 sm:grid-cols-2">
		{#each data.threads as t (t.id)}
			<li>
				<a
					href={resolve('/(app)/threads/[slug]', { slug: t.slug })}
					class="card card-hover flex h-full flex-col p-4"
				>
					<div class="flex items-start justify-between gap-3">
						<span class="font-medium">{t.title}</span>
						<Badge value={t.kind} />
					</div>
					{#if t.nextStep}
						<p class="mt-2 flex items-start gap-1.5 text-sm text-brand-700">
							<CornerDownRight class="mt-0.5 size-3.5 shrink-0" /> Next: {t.nextStep}
						</p>
					{/if}
					<p class="mt-auto pt-3 text-xs text-zinc-400">
						{plural(t._count.entries, 'entry', 'entries')} · {plural(
							t._count.openLoops,
							'open loop',
							'open loops'
						)} · last active {timeAgo(t.lastActivityAt)}
					</p>
				</a>
			</li>
		{/each}
	</ul>
{/if}
