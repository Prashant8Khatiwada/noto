<script lang="ts">
	import { enhance } from '$app/forms';
	import type { Snippet } from 'svelte';
	import type { HTMLFormAttributes } from 'svelte/elements';
	import { toast } from './toast.svelte.js';
	import { setFormState } from './form-context.js';

	type Props = Omit<HTMLFormAttributes, 'method'> & {
		/** Form action, e.g. "?/create" */
		action: string;
		/** Clear the inputs after a successful submit */
		reset?: boolean;
		/** Toast shown after a successful submit */
		success?: string;
		children: Snippet;
	};
	let { action, reset = false, success, children, ...rest }: Props = $props();

	let pending = $state(false);
	setFormState({
		get pending() {
			return pending;
		}
	});
</script>

<form
	method="POST"
	{action}
	{...rest}
	use:enhance={() => {
		pending = true;
		return async ({ result, update }) => {
			await update({ reset });
			pending = false;
			if (result.type === 'success' && success) toast.success(success);
			if (result.type === 'error') toast.error('Something went wrong. Please try again.');
		};
	}}
>
	{@render children()}
</form>
