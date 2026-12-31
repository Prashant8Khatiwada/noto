<script lang="ts">
	import Drawn from './Drawn.svelte';
	import type { IconProps } from './types.js';
	let props: IconProps = $props();
</script>

<Drawn {...props}>
	<path class="tint" d="M6.5 16a5.5 5.5 0 0 1 11 0Z" />
	<path d="M3 16h18M7.5 20h9M12 4v2.75M4.9 7.9l1.8 1.8M19.1 7.9l-1.8 1.8" />
</Drawn>
