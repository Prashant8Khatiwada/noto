<script lang="ts">
	import PageHeader from '#lib/components/app/PageHeader.svelte';
	import RoadEditor from '#lib/components/roadmap/RoadEditor.svelte';
	import RoadSource from '#lib/components/roadmap/RoadSource.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<PageHeader title="New roadmap" />
<RoadSource value="own" projectId={data.projectId} />
<RoadEditor projects={data.projects} projectId={data.projectId} error={form?.roadError} />
