<script lang="ts">
	import Drawn from './Drawn.svelte';
	import type { IconProps } from './types.js';
	let props: IconProps = $props();
</script>

<Drawn {...props}>
	<path d="M19.8 8.5A8.5 8.5 0 1 1 15.5 4.2" />
	<circle cx="18.2" cy="5.8" r="0.6" fill="currentColor" />
	<circle class="tint" cx="12" cy="12" r="3" />
</Drawn>
