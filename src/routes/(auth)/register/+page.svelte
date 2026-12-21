<script lang="ts">
	import { resolve } from '$app/paths';
	import Field from '#lib/components/ui/Field.svelte';
	import Form from '#lib/components/ui/Form.svelte';
	import PasswordInput from '#lib/components/ui/PasswordInput.svelte';
	import SubmitButton from '#lib/components/ui/SubmitButton.svelte';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<svelte:head><title>Create an account · Noto</title></svelte:head>

<h1 class="text-lg font-semibold">Create your account</h1>
<p class="mb-5 text-sm text-zinc-500">It takes ten seconds.</p>

<Form action="" class="space-y-4">
	<Field label="Name" errors={form?.errors?.name}>
		<input
			name="name"
			type="text"
			autocomplete="name"
			value={form?.name ?? ''}
			required
			class="input"
		/>
	</Field>
	<Field label="Email" errors={form?.errors?.email}>
		<input
			name="email"
			type="email"
			autocomplete="email"
			value={form?.email ?? ''}
			required
			class="input"
		/>
	</Field>
	<Field label="Password" hint="at least 8 characters" errors={form?.errors?.password}>
		<PasswordInput name="password" autocomplete="new-password" minlength={8} required />
	</Field>
	<SubmitButton class="w-full">Create account</SubmitButton>
</Form>

<p class="mt-5 text-center text-sm text-zinc-500">
	Already have an account?
	<a href={resolve('/(auth)/login')} class="font-medium text-brand-600 hover:underline">Log in</a>
</p>
