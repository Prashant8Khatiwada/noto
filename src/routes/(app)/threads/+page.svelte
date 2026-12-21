<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import { createThreadSchema } from '#lib/schemas/thread.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	// Single source of truth: the same list the server validates against
	const kinds = createThreadSchema.shape.kind.options;
</script>

<h1 class="mb-4 text-xl font-medium">Threads</h1>

<form method="POST" action="?/create" use:enhance class="mb-8 flex flex-wrap gap-2">
	<input
		name="title"
		placeholder="New thread, e.g. Learning SvelteKit"
		required
		value={form?.values?.title ?? ''}
		class="flex-1 rounded border px-3 py-2"
	/>
	<select name="kind" class="rounded border px-2">
		{#each kinds as k (k)}<option value={k}>{k.toLowerCase()}</option>{/each}
	</select>
	<button class="rounded bg-black px-4 py-2 text-white">Create</button>
	{#if form?.errors?.title}<p class="w-full text-sm text-red-600">{form.errors.title[0]}</p>{/if}
</form>

{#if data.threads.length === 0}
	<p class="text-neutral-500">No threads yet. Create your first one above.</p>
{:else}
	<ul class="divide-y rounded border">
		{#each data.threads as t (t.id)}
			<li>
				<a
					href={resolve('/(app)/threads/[slug]', { slug: t.slug })}
					class="block px-4 py-3 hover:bg-neutral-50"
				>
					<div class="flex items-center justify-between">
						<span class="font-medium">{t.title}</span>
						<span class="text-xs text-neutral-500">{t.kind.toLowerCase()}</span>
					</div>
					{#if t.nextStep}<p class="mt-1 text-sm text-neutral-600">Next: {t.nextStep}</p>{/if}
					<p class="mt-1 text-xs text-neutral-400">
						{t._count.entries} entries · {t._count.openLoops} open loops · last active {t.lastActivityAt.toLocaleDateString()}
					</p>
				</a>
			</li>
		{/each}
	</ul>
{/if}
