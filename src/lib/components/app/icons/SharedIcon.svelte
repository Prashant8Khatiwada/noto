<script lang="ts">
	import Drawn from './Drawn.svelte';
	import type { IconProps } from './types.js';
	let props: IconProps = $props();
</script>

<Drawn {...props}>
	<circle class="tint" cx="9" cy="8" r="3.25" />
	<path
		d="M3 19c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5M15.5 5.1a3.25 3.25 0 0 1 0 5.8M17.5 14c2.1.7 3.5 2.5 3.5 5"
	/>
</Drawn>
