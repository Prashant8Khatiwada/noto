<script lang="ts">
	import { resolve } from '$app/paths';
	import BookOpen from '@lucide/svelte/icons/book-open';
	import EmptyState from '#lib/components/ui/EmptyState.svelte';
	import PageHeader from '#lib/components/ui/PageHeader.svelte';
</script>

<PageHeader
	title="Knowledge"
	description="Everything you've captured, across all threads, in one searchable place."
/>

<EmptyState icon={BookOpen} title="Coming soon">
	This page will collect all your entries and saved resources, with filters by kind and thread.
	Until then, your entries live on each
	<a href={resolve('/(app)/threads')} class="font-medium text-brand-600 hover:underline">thread</a>.
</EmptyState>
