<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const firstName = $derived(data.user.name?.split(' ')[0] ?? 'there');
</script>

<h1 class="text-2xl font-medium">Welcome back, {firstName}</h1>
<p class="text-sm text-neutral-500">Pick up where you left off.</p>

{#if data.threads.length === 0}
	<section class="mt-8 rounded border border-dashed border-neutral-300 p-6 text-sm text-neutral-500">
		No active threads yet.
		<a href={resolve('/(app)/threads')} class="text-neutral-900 underline">Create your first one</a>.
	</section>
{:else}
	<div class="mt-8 grid gap-8 lg:grid-cols-3">
		<section class="lg:col-span-2">
			<h2 class="mb-2 text-sm font-medium">Active threads</h2>
			<ul class="divide-y rounded border">
				{#each data.threads as t (t.id)}
					<li>
						<a
							href={resolve('/(app)/threads/[slug]', { slug: t.slug })}
							class="block px-4 py-3 hover:bg-neutral-50"
						>
							<div class="flex items-center justify-between">
								<span class="font-medium">{t.title}</span>
								<span class="text-xs text-neutral-500">
									{t.kind.toLowerCase()} · {t.lastActivityAt.toLocaleDateString()}
								</span>
							</div>
							{#if t.nextStep}
								<p class="mt-1 text-sm text-neutral-700">Next: {t.nextStep}</p>
							{:else}
								<p class="mt-1 text-sm text-neutral-400 italic">No next step set</p>
							{/if}
							{#if t._count.openLoops > 0}
								<p class="mt-1 text-xs text-neutral-400">{t._count.openLoops} open {t._count.openLoops === 1 ? 'loop' : 'loops'}</p>
							{/if}
						</a>
					</li>
				{/each}
			</ul>
		</section>

		<section>
			<h2 class="mb-2 text-sm font-medium">Open loops</h2>
			<ul class="space-y-2">
				{#each data.openLoops as l (l.id)}
					<li class="rounded border p-3 text-sm">
						<p>{l.title}</p>
						<p class="mt-1 text-xs text-neutral-400">
							{l.kind.toLowerCase().replace('_', ' ')}
							{#if l.thread}
								·
								<a
									href={resolve('/(app)/threads/[slug]', { slug: l.thread.slug })}
									class="underline hover:text-neutral-700">{l.thread.title}</a
								>
							{/if}
						</p>
					</li>
				{:else}
					<li class="text-sm text-neutral-500">Nothing open. Nice.</li>
				{/each}
			</ul>
		</section>
	</div>
{/if}
