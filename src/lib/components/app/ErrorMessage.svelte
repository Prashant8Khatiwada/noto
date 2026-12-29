<script lang="ts">
	// A page that isn't there or broke, from what SvelteKit says about it.
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.js';
	import Message from './Message.svelte';

	const missing = $derived(page.status === 404);
	// "Not Found" is all there is to say when nobody wrote a reason
	const reason = $derived(
		page.error?.message && !['Not Found', 'Not found'].includes(page.error.message)
			? page.error.message
			: ''
	);
</script>

<svelte:head>
	<title>{missing ? 'Not found' : 'Error'} · Sketchroad</title>
</svelte:head>

<Message
	size="page"
	kind={missing ? 'lost' : 'broken'}
	title={missing ? 'This road leads nowhere' : reason || 'Something went wrong'}
	description={missing
		? reason || 'The page may have moved, been deleted, or belong to another account.'
		: `Try again in a moment.${page.error?.ref ? ` If it keeps happening, tell us this: ${page.error.ref}` : ''}`}
>
	<Button href={resolve('/(app)/today')}>Back to Today</Button>
	{#if !missing}
		<Button variant="outline" onclick={() => location.reload()}>Try again</Button>
	{/if}
</Message>
