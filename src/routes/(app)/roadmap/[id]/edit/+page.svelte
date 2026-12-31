<script lang="ts">
	import RoadEditor from '#lib/components/roadmap/RoadEditor.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

{#key data.road.id}
	<RoadEditor
		today={data.today}
		road={data.road}
		waiting={data.waiting}
		quizzes={data.quizzes}
		error={form?.roadError}
	/>
{/key}
