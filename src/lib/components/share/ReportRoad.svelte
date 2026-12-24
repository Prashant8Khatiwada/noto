<script lang="ts">
	// Telling us that a published roadmap shouldn't be there.
	import { resolve } from '$app/paths';
	import Flag from '@lucide/svelte/icons/flag';
	import Choice from '#lib/components/app/Choice.svelte';
	import Form from '#lib/components/app/Form.svelte';
	import SubmitButton from '#lib/components/app/SubmitButton.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { REPORT_REASONS } from '#lib/published.js';

	type Props = {
		slug: string;
		signedIn: boolean;
		form: { reported?: boolean; reportError?: string } | null;
	};
	let { slug, signedIn, form }: Props = $props();
	let open = $state(false);
	let reason = $state('');
	const login = $derived(
		`${resolve('/(auth)/login')}?next=${encodeURIComponent(resolve('/r/[slug]', { slug }))}`
	);
</script>

{#if form?.reported}
	<p class="px-2.5 py-2 text-sm leading-6 text-muted-foreground" role="status">
		Thank you. We’ve noted it.
	</p>
{:else if open}
	<Form action="?/report" class="mt-2 grid gap-2 px-2.5">
		<p class="text-sm font-medium">What’s wrong with it?</p>
		{#each REPORT_REASONS as r (r)}
			<Choice
				name="reason"
				value={r}
				checked={reason === r}
				onchoose={() => (reason = r)}
				mark
				class="py-2 text-sm"
			>
				{r}
			</Choice>
		{/each}
		{#if form?.reportError}
			<p class="text-sm text-destructive" role="alert">{form.reportError}</p>
		{/if}
		<div class="mt-1 flex gap-1">
			<SubmitButton size="sm" disabled={!reason}>Report it</SubmitButton>
			<Button variant="ghost" size="sm" onclick={() => (open = false)}>Cancel</Button>
		</div>
	</Form>
{:else}
	<!-- eslint-disable svelte/no-navigation-without-resolve -- resolved above -->
	<Button
		variant="ghost"
		size="sm"
		class="text-muted-foreground"
		{...signedIn ? { onclick: () => (open = true) } : { href: login }}
	>
		<Flag /> Report this page
	</Button>
	<!-- eslint-enable svelte/no-navigation-without-resolve -->
{/if}
