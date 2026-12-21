<script lang="ts">
	import { resolve } from '$app/paths';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PasswordInput from '#lib/components/ui/PasswordInput.svelte';
	import SubmitButton from '#lib/components/ui/SubmitButton.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<svelte:head><title>Log in · Noto</title></svelte:head>

<h1 class="text-lg font-semibold">Welcome back</h1>
<p class="mb-5 text-sm text-zinc-500">Log in to pick up where you left off.</p>

<Form action="" class="space-y-4">
	<Field label="Email">
		<input
			name="email"
			type="email"
			autocomplete="email"
			value={form?.email ?? ''}
			required
			class="input"
		/>
	</Field>
	<Field label="Password">
		<PasswordInput name="password" autocomplete="current-password" required />
	</Field>
	{#if form?.message}
		<p class="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{form.message}</p>
	{/if}
	<SubmitButton class="w-full">Log in</SubmitButton>
</Form>

<p class="mt-5 text-center text-sm text-zinc-500">
	New here?
	<a href={resolve('/(auth)/register')} class="font-medium text-brand-600 hover:underline">
		Create an account
	</a>
</p>
