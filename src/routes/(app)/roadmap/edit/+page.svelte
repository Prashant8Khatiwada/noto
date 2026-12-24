<script lang="ts">
	// A project whose road hasn't been drawn: its open to-dos are laid out as a start
	import RoadEditor from '#lib/components/roadmap/RoadEditor.svelte';
	import { todoStop } from '#lib/road-draft.js';
	import { MAX_STOPS } from '#lib/schemas/roadmap.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

{#key data.project.id}
	<RoadEditor
		today={data.today}
		project={data.project}
		start={data.waiting.project.slice(0, MAX_STOPS).map(todoStop)}
		waiting={data.waiting}
		error={form?.roadError}
	/>
{/key}
