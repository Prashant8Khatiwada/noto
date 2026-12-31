<script lang="ts">
	import Drawn from './Drawn.svelte';
	import type { IconProps } from './types.js';
	let props: IconProps = $props();
</script>

<Drawn {...props}>
	<circle cx="12" cy="12" r="8.5" />
	<path class="tint" d="m15.75 8.25-2.25 5.25-5.25 2.25 2.25-5.25Z" />
</Drawn>
