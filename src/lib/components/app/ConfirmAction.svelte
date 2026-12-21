<script lang="ts">
	import type { Snippet } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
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
	<Button variant="ghost" size="sm" class="text-destructive" onclick={() => (confirming = true)}>
		{label}
	</Button>
{:else}
	<Form {action} {success} class="flex flex-wrap items-center gap-2 text-sm">
		{@render children?.()}
		<span>{question}</span>
		<input type="hidden" name="confirm" value="1" />
		<SubmitButton variant="destructive" size="sm">{confirmLabel}</SubmitButton>
		<Button variant="ghost" size="sm" onclick={() => (confirming = false)}>Cancel</Button>
	</Form>
{/if}
