<script lang="ts">
	import Drawn from './Drawn.svelte';
	import type { IconProps } from './types.js';
	let props: IconProps = $props();
</script>

<Drawn {...props}>
	<circle class="tint" cx="5.5" cy="18.5" r="2" />
	<path d="M7.5 18.5H15a3.25 3.25 0 0 0 0-6.5H9a3 3 0 0 1 0-6h4" />
	<path class="tint" d="M16.5 3v5.5M16.5 3l4.5 2-4.5 2Z" />
</Drawn>
