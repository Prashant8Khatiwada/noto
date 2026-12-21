<script lang="ts">
	/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-call --
	   ESLint can't see ButtonProps (it comes from a .svelte module); svelte-check does type it */
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import { Button, type ButtonProps } from '#lib/components/ui/button/index.js';
	import { getFormState } from './form-context.js';

	let { children, disabled, ...rest }: ButtonProps = $props();

	// Inside <Form>, disables itself and shows a spinner while submitting
	const form = getFormState();
	const pending = $derived(form?.pending ?? false);
</script>

<Button type="submit" disabled={pending || disabled} aria-busy={pending} {...rest}>
	{#if pending}<LoaderCircle class="animate-spin" />{/if}
	{@render children?.()}
</Button>
