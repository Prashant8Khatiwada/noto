<script lang="ts">
	import Drawn from './Drawn.svelte';
	import type { IconProps } from './types.js';
	let props: IconProps = $props();
</script>

<Drawn {...props}>
	<circle class="tint" cx="12" cy="12" r="8.5" />
	<path d="M9.6 9.6a2.45 2.45 0 1 1 3.7 2.1c-.9.5-1.3 1-1.3 1.9" />
	<circle cx="12" cy="16.5" r="0.5" fill="currentColor" />
</Drawn>
