<script lang="ts">
	// A button that asks first (in the shared confirm dialog), then posts a form action.
	import { enhance } from '$app/forms';
	import type { Snippet } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { Button } from '#lib/components/ui/button/index.js';
	import { confirm } from './confirm.svelte.js';

	type Props = {
		action: string;
		/** Text of the button */
		label: string;
		/** Title of the confirm dialog */
		question: string;
		/** One line under the question: what happens */
		description?: string;
		confirmLabel?: string;
		success?: string;
		/** Hidden inputs etc. */
		children?: Snippet;
	};
	let {
		action,
		label,
		question,
		description,
		confirmLabel = 'Yes',
		success,
		children
	}: Props = $props();

	let form = $state<HTMLFormElement>();
	let pending = $state(false);

	async function ask() {
		const yes = await confirm({ title: question, description, confirmLabel, destructive: true });
		if (yes) form?.requestSubmit();
	}
</script>

<Button
	variant="ghost"
	size="sm"
	class="text-destructive hover:text-destructive"
	disabled={pending}
	onclick={ask}
>
	{label}
</Button>
<form
	bind:this={form}
	method="POST"
	{action}
	hidden
	use:enhance={() => {
		pending = true;
		return async ({ result, update }) => {
			await update();
			pending = false;
			const done =
				result.type === 'success' ||
				// what was deleted had its own page; /login means the session ended
				(result.type === 'redirect' && !result.location.startsWith('/login'));
			if (done && success) toast.success(success);
			if (result.type === 'error') toast.error('Something went wrong. Please try again.');
		};
	}}
>
	{@render children?.()}
	<input type="hidden" name="confirm" value="1" />
</form>
