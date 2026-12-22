<script lang="ts">
	import { resolve } from '$app/paths';
	import Plus from '@lucide/svelte/icons/plus';
	import Layers from '@lucide/svelte/icons/layers';
	import CornerDownRight from '@lucide/svelte/icons/corner-down-right';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as NativeSelect from '#lib/components/ui/native-select/index.js';
	import EmptyState from '#lib/components/app/EmptyState.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import KindBadge from '#lib/components/app/KindBadge.svelte';
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { humanize } from '#lib/components/app/tones.js';
	import { createThreadSchema } from '#lib/schemas/thread.js';
	import { terms } from '#lib/terms.js';
	import { timeAgo } from '#lib/utils/time.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// Single source of truth: the same list the server validates against
	const kinds = createThreadSchema.shape.kind.options;
	const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;
	// no activity for a week: worth a nudge ("still on?")
	const isQuiet = (d: Date) => Date.now() - d.getTime() > 7 * 864e5;
</script>

<PageHeader title={terms.projects.label} description={terms.projects.hint} />

<Form action="?/create" class="mb-8 rounded-xl border bg-card p-3">
	<div class="flex flex-col gap-2 sm:flex-row">
		<Input
			name="title"
			placeholder="New project, e.g. Move to Berlin, Learn SvelteKit"
			required
			aria-label="Project name"
			value={form?.values?.title ?? ''}
			class="h-9 flex-1"
		/>
		<NativeSelect.Root name="kind" aria-label="Kind" class="h-9 sm:w-36">
			{#each kinds as k (k)}<NativeSelect.Option value={k}>
					{humanize(k)}
				</NativeSelect.Option>{/each}
		</NativeSelect.Root>
		<SubmitButton size="lg"><Plus /> Create project</SubmitButton>
	</div>
	{#if form?.errors?.title}<p class="mt-2 text-sm text-destructive">{form.errors.title[0]}</p>{/if}
</Form>

{#if data.threads.length === 0}
	<EmptyState
		icon={Layers}
		title="No projects yet"
		description="Create your first one above. Anything you'll come back to over days or weeks is a good project."
	/>
{:else}
	<ul class="grid gap-3 sm:grid-cols-2">
		{#each data.threads as t (t.id)}
			<li>
				<a
					href={resolve('/(app)/projects/[slug]', { slug: t.slug })}
					class="flex h-full flex-col rounded-xl border bg-card p-4 transition hover:shadow-md"
				>
					<div class="flex items-start justify-between gap-3">
						<span class="font-medium">{t.title}</span>
						<KindBadge value={t.kind} />
					</div>
					{#if t.nextStep}
						<p class="mt-2 flex items-start gap-1.5 text-sm text-primary">
							<CornerDownRight class="mt-0.5 size-3.5 shrink-0" /> Next: {t.nextStep}
						</p>
					{/if}
					<p class="mt-auto pt-3 text-xs text-muted-foreground">
						{plural(t.openCount, 'open loop', 'open loops')} · {plural(
							t.noteCount,
							'note',
							'notes'
						)} ·
						{#if isQuiet(t.lastActivityAt)}
							<span class="font-medium text-warning" title="No activity for over a week. Still on?">
								quiet since {timeAgo(t.lastActivityAt)}
							</span>
						{:else}
							active {timeAgo(t.lastActivityAt)}
						{/if}
					</p>
				</a>
			</li>
		{/each}
	</ul>
{/if}
