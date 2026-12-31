<script lang="ts">
	// "Maya asks you to come along": the road ahead, and one thing to press.
	import { resolve } from '$app/paths';
	import Form from '#lib/components/app/Form.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import RoadMap from '#lib/components/roadmap/RoadMap.svelte';
	import PublicHeader from '#lib/components/share/PublicHeader.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { Stop } from '#lib/roadmap.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const stops = $derived<Stop[]>(
		data.stops.map((s, place) => ({
			id: String(place),
			body: s.title,
			label: s.label,
			icon: s.icon,
			day: null,
			done: false,
			steps: [],
			place,
			closed: null
		}))
	);
	const next = $derived(
		`?next=${encodeURIComponent(resolve('/walk/[token]', { token: data.token }))}`
	);
</script>

<svelte:head><title>Walk along: {data.title} · Sketchroad</title></svelte:head>

<PublicHeader signedIn={data.signedIn} />
<main class="mx-auto max-w-6xl px-4 pt-14 pb-28 sm:px-6 lg:px-10">
	<p class="font-hand text-xl leading-7 text-primary">{data.by} asks you to come along</p>
	<h1
		class="mt-1 max-w-3xl text-4xl leading-tight font-semibold tracking-tight text-balance sm:text-5xl sm:leading-14"
	>
		{data.title}
	</h1>
	<p class="mt-5 max-w-2xl text-lg leading-8 text-pretty text-muted-foreground">
		One road, everyone at their own pace. You tick off what you did, and see how far the others are.{#if data.others > 0}
			{data.others === 1 ? 'One more person is' : `${data.others} more people are`} on it already.{/if}
	</p>
	{#if data.musts}
		<p class="mt-3 max-w-2xl text-lg leading-8 text-muted-foreground">
			{data.musts === 1 ? 'One stop has a quiz' : `${data.musts} stops have a quiz`} that must be answered
			to go on.
		</p>
	{/if}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved, with where to go after -->
	<div class="mt-8 flex flex-wrap items-center gap-2">
		{#if data.signedIn}
			<Form action="">
				<SubmitButton size="lg">Walk along</SubmitButton>
			</Form>
		{:else}
			<Button size="lg" href="{resolve('/(auth)/register')}{next}">Walk along</Button>
			<Button size="lg" variant="ghost" href="{resolve('/(auth)/login')}{next}">
				I have an account
			</Button>
		{/if}
	</div>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
	{#if form?.walkError}
		<p class="mt-4 text-sm text-destructive" role="alert">{form.walkError}</p>
	{/if}
	<div class="mt-16">
		<RoadMap {stops} goal={data.title} today="2000-01-01" plan intro />
	</div>
</main>
