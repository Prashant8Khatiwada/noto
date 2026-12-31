<script lang="ts">
	import Drawn from './Drawn.svelte';
	import type { IconProps } from './types.js';
	let props: IconProps = $props();
</script>

<Drawn {...props}>
	<!-- where the way forks, and the way that was taken -->
	<path d="M12 20.5v-6c0-3 5.5-2.5 5.5-7V4.5M15 7l2.5-2.6L20 7" />
	<path opacity="0.5" d="M10.6 11.7C9 10.6 6.5 10.4 6.5 7.5V4.5M4 7l2.5-2.6L9 7" />
</Drawn>
