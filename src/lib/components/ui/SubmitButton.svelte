<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import { getFormState } from './form-context.js';

	type Props = HTMLButtonAttributes & {
		variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
		size?: 'sm' | 'md';
		children: Snippet;
	};
	let { variant = 'primary', size = 'md', class: cls, children, ...rest }: Props = $props();

	// Inside <Form>, disables itself and shows a spinner while submitting
	const form = getFormState();
	const pending = $derived(form?.pending ?? false);
</script>

<button
	type="submit"
	disabled={pending}
	aria-busy={pending}
	class={['btn', `btn-${variant}`, size === 'sm' && 'btn-sm', cls]}
	{...rest}
>
	{#if pending}<LoaderCircle class="size-4 animate-spin" />{/if}
	{@render children()}
</button>
