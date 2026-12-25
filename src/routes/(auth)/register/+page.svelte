<script lang="ts">
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Input } from '#lib/components/ui/input/index.js';
	import Field from '#lib/components/app/Field.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import PasswordInput from '#lib/components/app/PasswordInput.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head>
	<title>Create an account · Sketchroad</title>
	<meta name="robots" content="noindex" />
</svelte:head>

{#if page.url.searchParams.has('deleted')}
	<p class="mb-5 rounded-lg bg-muted px-3 py-2 text-sm" role="status">
		Your account and everything in it has been deleted.
	</p>
{/if}

<h1 class="text-lg font-semibold">Create your account</h1>
<p class="mb-5 text-sm text-muted-foreground">Free, and it takes ten seconds.</p>

<Form action="" class="grid gap-4">
	<Field label="Name" errors={form?.errors?.name}>
		<Input name="name" type="text" autocomplete="name" value={form?.name ?? ''} required />
	</Field>
	<Field label="Email" errors={form?.errors?.email}>
		<Input name="email" type="email" autocomplete="email" value={form?.email ?? ''} required />
	</Field>
	<Field label="Password" hint="at least 8 characters" errors={form?.errors?.password}>
		<PasswordInput name="password" autocomplete="new-password" minlength={8} required />
	</Field>
	<SubmitButton size="lg" class="w-full">Create account</SubmitButton>
</Form>

<p class="mt-5 text-center text-sm text-muted-foreground">
	Already have an account?
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- resolved -->
	<a
		href="{resolve('/(auth)/login')}{data.next ? `?next=${encodeURIComponent(data.next)}` : ''}"
		class="font-medium text-primary hover:underline"
	>
		Log in
	</a>
</p>
