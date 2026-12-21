<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<a href={resolve('/(app)/threads')} class="text-sm text-neutral-500 hover:underline">← Threads</a>

<h1 class="mt-2 text-xl font-medium">{data.thread.title}</h1>
<p class="text-xs text-neutral-500">{data.thread.kind.toLowerCase()}</p>

{#if data.thread.description}
	<p class="mt-4 text-neutral-700">{data.thread.description}</p>
{/if}
{#if data.thread.nextStep}
	<p class="mt-4 text-sm"><span class="font-medium">Next step:</span> {data.thread.nextStep}</p>
{/if}
