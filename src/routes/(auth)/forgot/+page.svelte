<script lang="ts">
	import { resolve } from '$app/paths';
	import Field from '#lib/components/app/Field.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { Input } from '#lib/components/ui/input/index.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Forgot your password · Sketchroad</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#if form?.sent}
	<div role="status">
		<h1 class="text-lg font-semibold">Look in your inbox</h1>
		<p class="mt-1 text-sm leading-6 text-muted-foreground">
			If there’s an account for <span class="font-medium text-foreground">{form.sent}</span>, a link
			to choose a new password is on its way. It works for an hour. Nothing there? Look in the spam
			folder too.
		</p>
	</div>
{:else}
	<h1 class="text-lg font-semibold">Forgot your password?</h1>
	{#if data.ready}
		<p class="mb-5 text-sm text-muted-foreground">We’ll send you a link to choose a new one.</p>
		<Form action="" class="grid gap-4">
			<Field label="Email" errors={form?.error ? [form.error] : undefined}>
				<Input name="email" type="email" autocomplete="email" value={form?.email ?? ''} required />
			</Field>
			<SubmitButton size="lg" class="w-full">Send the link</SubmitButton>
		</Form>
	{:else}
		<p class="mt-1 text-sm leading-6 text-muted-foreground">
			This server can’t send email yet, so there is no link to send. Ask whoever runs it for help.
		</p>
	{/if}
{/if}

<p class="mt-5 text-center text-sm">
	<a href={resolve('/(auth)/login')} class="font-medium text-primary hover:underline">
		Back to logging in
	</a>
</p>
