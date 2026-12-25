<script lang="ts">
	import { resolve } from '$app/paths';
	import Field from '#lib/components/app/Field.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import PasswordInput from '#lib/components/app/PasswordInput.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Choose a new password · Sketchroad</title></svelte:head>

{#if data.works}
	<h1 class="text-lg font-semibold">Choose a new password</h1>
	<p class="mb-5 text-sm text-muted-foreground">You’ll be signed out on every other device.</p>
	<Form action="" class="grid gap-4">
		<Field label="New password" hint="at least 8 characters">
			<PasswordInput name="password" autocomplete="new-password" minlength={8} required />
		</Field>
		<Field label="Once more">
			<PasswordInput name="confirm" autocomplete="new-password" minlength={8} required />
		</Field>
		{#if form?.error}
			<p class="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
				{form.error}
			</p>
		{/if}
		<SubmitButton size="lg" class="w-full">Save and log in</SubmitButton>
	</Form>
{:else}
	<h1 class="text-lg font-semibold">This link doesn’t work any more</h1>
	<p class="mt-1 text-sm leading-6 text-muted-foreground">
		It works once, for an hour. <a
			href={resolve('/(auth)/forgot')}
			class="font-medium text-primary hover:underline"
		>
			Send a new one
		</a>.
	</p>
{/if}
