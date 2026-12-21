<script lang="ts">
	import { resolve } from '$app/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<main class="mx-auto mt-24 flex max-w-sm flex-col gap-4 px-4">
	<h1 class="text-2xl font-semibold">Welcome</h1>

	{#if data.user}
		<p class="text-sm text-neutral-600">
			Signed in as <span class="font-medium text-neutral-900">{data.user.email}</span>
		</p>
		<form method="POST" action={resolve('/logout')}>
			<button class="w-full rounded bg-black px-3 py-2 text-white">Log out</button>
		</form>
	{:else}
		<p class="text-sm text-neutral-600">Sign in to continue or create a new account.</p>
		<div class="flex flex-col gap-2">
			<a
				href={resolve('/(auth)/login')}
				class="rounded bg-black px-3 py-2 text-center text-white"
			>
				Log in
			</a>
			<a
				href={resolve('/(auth)/register')}
				class="rounded border border-neutral-300 px-3 py-2 text-center"
			>
				Create an account
			</a>
		</div>
	{/if}
</main>
