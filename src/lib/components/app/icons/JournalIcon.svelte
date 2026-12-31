<script lang="ts">
	import Drawn from './Drawn.svelte';
	import type { IconProps } from './types.js';
	let props: IconProps = $props();
</script>

<Drawn {...props}>
	<path
		class="tint"
		d="M6.5 3.5h10a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2h-10A1.5 1.5 0 0 1 5 19V5a1.5 1.5 0 0 1 1.5-1.5Z"
	/>
	<path d="M11.5 3.5v6l2-1.5 2 1.5v-6M8.5 13.75h6.5M8.5 17h4" />
</Drawn>
