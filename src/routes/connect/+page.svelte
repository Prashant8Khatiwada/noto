<script lang="ts">
	import { page } from '$app/state';
	import ConnectSteps from '#lib/components/app/ConnectSteps.svelte';
	import PublicHeader from '#lib/components/share/PublicHeader.svelte';
	import { SCOPES } from '#lib/connections.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const title = 'Sketchroad in ChatGPT and Claude';
	const about =
		'Connect ChatGPT or Claude to Sketchroad, and a plan from your chat becomes a roadmap you can walk, without copying anything.';
</script>

<svelte:head>
	<title>{title}</title>
	<meta name="description" content={about} />
	<link rel="canonical" href="{page.url.origin}/connect" />
	<meta property="og:title" content={title} />
	<meta property="og:description" content={about} />
	<meta property="og:url" content="{page.url.origin}/connect" />
	<meta property="og:image" content="{page.url.origin}/social.png" />
	<meta name="twitter:card" content="summary_large_image" />
</svelte:head>

<PublicHeader signedIn={false} />
<main class="mx-auto max-w-2xl px-4 pt-14 pb-28 sm:px-6">
	<h1 class="text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl">
		{title}
	</h1>
	<p class="mt-4 mb-12 text-base leading-7 text-pretty text-muted-foreground">{about}</p>
	<ConnectSteps address={data.address} />
	<section class="mt-12 border-t pt-8">
		<h2 class="mb-3 text-base font-semibold">What it can do</h2>
		<ul class="grid list-disc gap-2 pl-5 text-[15px] leading-7 text-muted-foreground">
			{#each Object.values(SCOPES) as s (s)}<li>{s}.</li>{/each}
			<li>It can’t delete, publish or share anything, and never sees your password.</li>
			<li>Sketchroad gets only what the assistant saves, not the rest of your chat.</li>
			<li>Disconnect it in Settings whenever you like. It stops at once.</li>
		</ul>
	</section>
</main>
