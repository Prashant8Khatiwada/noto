<script lang="ts">
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import RoadEditor from '#lib/components/roadmap/RoadEditor.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<PageHeader title="Edit the roadmap" tabTitle="Edit {data.road.title}" />
{#key data.road.id}<RoadEditor road={data.road} error={form?.roadError} />{/key}
