<script lang="ts">
	import { enhance } from '$app/forms';
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();
	let showPassword = $state(false);
</script>

<form method="POST" use:enhance class="mx-auto mt-24 flex max-w-sm flex-col gap-3 px-4">
	<h1 class="text-xl font-medium">Create an account</h1>
	<div class="flex flex-col gap-1">
		<input
			name="name"
			type="text"
			value={form?.name ?? ''}
			placeholder="Name"
			required
			class="rounded border px-3 py-2"
		/>
		{#if form?.errors?.name?.[0]}
			<p class="text-sm text-red-600">{form.errors.name[0]}</p>
		{/if}
	</div>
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
		<div class="relative">
			<input
				name="password"
				type={showPassword ? 'text' : 'password'}
				placeholder="Password"
				required
				class="w-full rounded border px-3 py-2 pr-14"
			/>
			<button
				type="button"
				onclick={() => (showPassword = !showPassword)}
				aria-label={showPassword ? 'Hide password' : 'Show password'}
				class="absolute top-1/2 right-2 -translate-y-1/2 text-xs text-neutral-600 hover:text-neutral-900"
			>
				{showPassword ? 'Hide' : 'Show'}
			</button>
		</div>
		{#if form?.errors?.password?.[0]}
			<p class="text-sm text-red-600">{form.errors.password[0]}</p>
		{/if}
	</div>
	<button class="rounded bg-black px-3 py-2 text-white">Create account</button>
	<a href={resolve('/(auth)/login')} class="text-sm underline">Already have an account? Log in</a>
</form>
