<script lang="ts">
	// The top of Settings, Account and API & webhooks: one place, three tabs.
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import PageHeader from './PageHeader.svelte';
	import Segmented from './Segmented.svelte';

	let { tab }: { tab: string } = $props();
	const tabs = [
		{ label: 'General', href: resolve('/(app)/settings') },
		{ label: 'Account', href: resolve('/(app)/account') },
		{ label: 'API & webhooks', href: resolve('/(app)/developers') }
	];
</script>

<PageHeader title="Settings" tabTitle={tab} />
<div class="mb-8">
	<Segmented
		label="Settings pages"
		options={tabs.map((t) => ({ ...t, active: page.url.pathname === t.href }))}
	/>
</div>
