<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
</script>

<form method="POST" use:enhance class="mx-auto mt-24 flex max-w-sm flex-col gap-3 px-4">
	<h1 class="text-xl font-medium">Create an account</h1>
	<div class="flex flex-col gap-1">
		<input
			name="email"
			type="email"
			value={form?.email ?? ''}
			placeholder="Email"
			required
			class="rounded border px-3 py-2"
		/>
		{#if form?.errors?.email?.[0]}
			<p class="text-sm text-red-600">{form.errors.email[0]}</p>
		{/if}
	</div>
	<div class="flex flex-col gap-1">
		<input
			name="password"
			type="password"
			placeholder="Password"
			required
			class="rounded border px-3 py-2"
		/>
		{#if form?.errors?.password?.[0]}
			<p class="text-sm text-red-600">{form.errors.password[0]}</p>
		{/if}
	</div>
	<button class="rounded bg-black px-3 py-2 text-white">Create account</button>
	<a href={resolve('/(auth)/login')} class="text-sm underline">Already have an account? Log in</a>
</form>
