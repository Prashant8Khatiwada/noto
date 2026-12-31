<script lang="ts">
	import Drawn from './Drawn.svelte';
	import type { IconProps } from './types.js';
	let props: IconProps = $props();
</script>

<Drawn {...props}>
	<path class="tint" d="M9 17.25c0-1.6-.7-2.3-1.5-3.2a6 6 0 1 1 9 0c-.8.9-1.5 1.6-1.5 3.2Z" />
	<path d="M10 20.5h4" />
</Drawn>
