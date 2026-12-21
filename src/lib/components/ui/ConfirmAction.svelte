<script lang="ts">
	import type { Snippet } from 'svelte';
	import Form from './Form.svelte';
	import SubmitButton from './SubmitButton.svelte';

	type Props = {
		action: string;
		/** Text of the button that starts the confirm step */
		label: string;
		/** Question shown in the confirm step */
		question: string;
		confirmLabel?: string;
		success?: string;
		/** Hidden inputs etc. */
		children?: Snippet;
	};
	let { action, label, question, confirmLabel = 'Yes', success, children }: Props = $props();

	let confirming = $state(false);
</script>

{#if !confirming}
	<button
		type="button"
		class="btn btn-ghost btn-sm text-red-700"
		onclick={() => (confirming = true)}
	>
		{label}
	</button>
{:else}
	<Form {action} {success} class="flex flex-wrap items-center gap-2 text-sm">
		{@render children?.()}
		<span class="text-zinc-700">{question}</span>
		<SubmitButton variant="danger" size="sm">{confirmLabel}</SubmitButton>
		<button type="button" class="btn btn-ghost btn-sm" onclick={() => (confirming = false)}>
			Cancel
		</button>
	</Form>
{/if}
