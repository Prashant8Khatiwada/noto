<script lang="ts">
	import { resolve } from '$app/paths';
	import { Input } from '#lib/components/ui/input/index.js';
	import Field from '#lib/components/app/Field.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import PasswordInput from '#lib/components/app/PasswordInput.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const adding = $derived(data.next?.startsWith('/roadmap/add'));
</script>

<svelte:head>
	<title>Log in · Sketchroad</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<h1 class="text-lg font-semibold">Welcome back</h1>
<p class="mb-5 text-sm text-muted-foreground">
	{adding
		? 'Log in, and the roadmap is yours with what you ticked.'
		: 'Log in to pick up where you left off.'}
</p>

<Form action="" class="grid gap-4">
	<Field label="Email">
		<Input name="email" type="email" autocomplete="email" value={form?.email ?? ''} required />
	</Field>
	<Field label="Password">
		<PasswordInput name="password" autocomplete="current-password" required />
	</Field>
	{#if form?.message}
		<p class="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">{form.message}</p>
	{/if}
	<SubmitButton size="lg" class="w-full">Log in</SubmitButton>
</Form>

<p class="mt-5 text-center text-sm">
	<a href={resolve('/(auth)/forgot')} class="text-muted-foreground hover:underline">
		Forgot your password?
	</a>
</p>

<p class="mt-2 text-center text-sm text-muted-foreground">
	New here?
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved -->
	<a
		href="{resolve('/(auth)/register')}{data.next ? `?next=${encodeURIComponent(data.next)}` : ''}"
		class="font-medium text-primary hover:underline"
	>
		Create an account
	</a>
</p>
