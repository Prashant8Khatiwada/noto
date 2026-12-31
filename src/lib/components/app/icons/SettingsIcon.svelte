<script lang="ts">
	import Drawn from './Drawn.svelte';
	import type { IconProps } from './types.js';
	let props: IconProps = $props();
</script>

<Drawn {...props}>
	<path d="M4 7.5h8.5M17.5 7.5H20M4 16.5h2.5M11.5 16.5H20" />
	<circle class="tint" cx="15" cy="7.5" r="2.5" />
	<circle class="tint" cx="9" cy="16.5" r="2.5" />
</Drawn>
