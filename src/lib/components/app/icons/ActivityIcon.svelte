<script lang="ts">
	import Drawn from './Drawn.svelte';
	import type { IconProps } from './types.js';
	let props: IconProps = $props();
</script>

<Drawn {...props}>
	<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1L3.5 8.5M3.5 4v4.5H8" />
	<path d="M12 7.75V12l3 1.9" />
</Drawn>
