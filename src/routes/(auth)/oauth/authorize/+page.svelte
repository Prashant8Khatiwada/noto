<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import { LOCAL_APP } from '#lib/connections.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const local = $derived(data.app === LOCAL_APP);
</script>

<svelte:head>
	<title>Connect · Sketchroad</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#if data.app}
	<h1 class="text-lg leading-6 font-semibold text-balance">
		Connect {local ? 'an app on your computer' : data.app} to Sketchroad?
	</h1>
	<p class="mt-1.5 text-sm break-words text-muted-foreground">Signed in as {data.email}</p>

	<p class="mt-6 text-sm font-medium">It will be able to</p>
	<ul class="mt-2.5 grid gap-2.5 text-sm leading-6">
		{#each data.may as line (line)}
			<li class="flex gap-2.5"><Check class="mt-1 size-4 shrink-0 text-primary" />{line}</li>
		{/each}
	</ul>
	<p class="mt-5 text-sm leading-6 text-muted-foreground">
		It can’t delete anything, publish anything or see your password. What it looks up here becomes
		part of your chat there. You can disconnect it in Settings any time.
	</p>

	<div class="mt-5 rounded-lg bg-muted/60 px-3 py-2.5 text-sm leading-6">
		{#if local}
			It calls itself “{data.name}” and runs at <span class="font-medium">{data.host}</span>. Only
			go on if you just started this yourself.
		{:else}
			You’ll go back to <span class="font-medium">{data.host}</span>.
		{/if}
	</div>

	{#if form?.message}
		<p class="mt-4 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
			{form.message}
		</p>
	{/if}
	<!-- a plain form: the answer leads out of Sketchroad -->
	<form method="POST" class="mt-6 grid gap-2">
		<Button type="submit" name="answer" value="yes" size="lg">Connect</Button>
		<Button type="submit" name="answer" value="no" size="lg" variant="ghost">Not now</Button>
	</form>
{:else}
	<h1 class="text-lg font-semibold">This can’t be connected</h1>
	<p class="mt-2 text-sm leading-6 text-muted-foreground">
		{data.problem} Go back to the app and start connecting again.
	</p>
{/if}
