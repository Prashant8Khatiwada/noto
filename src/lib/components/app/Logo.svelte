<script lang="ts">
	import { cn } from '#lib/utils.js';

	let {
		size = 'md',
		class: className = ''
	}: {
		size?: 'sm' | 'md' | 'lg';
		class?: string;
	} = $props();

	const id = $props.id();
	const sizes = {
		sm: 'size-6',
		md: 'size-7',
		lg: 'size-10'
	} as const;
</script>

<svg
	viewBox="0 0 64 64"
	fill="none"
	aria-hidden="true"
	class={cn('shrink-0 rounded-[25%] shadow-xs', sizes[size], className)}
>
	<defs>
		<linearGradient id="{id}-bg" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">
			<stop offset="0" stop-color="#1e293b" />
			<stop offset="1" stop-color="#0f172a" />
		</linearGradient>
		<radialGradient
			id="{id}-glow"
			cx="0"
			cy="0"
			r="1"
			gradientUnits="userSpaceOnUse"
			gradientTransform="translate(18 14) rotate(45) scale(52)"
		>
			<stop offset="0" stop-color="#3b82f6" stop-opacity="0.45" />
			<stop offset="1" stop-color="#3b82f6" stop-opacity="0" />
		</radialGradient>
		<linearGradient id="{id}-back" x1="10" y1="12" x2="40" y2="48" gradientUnits="userSpaceOnUse">
			<stop offset="0" stop-color="#60a5fa" />
			<stop offset="1" stop-color="#2563eb" />
		</linearGradient>
		<linearGradient id="{id}-paper" x1="18" y1="13" x2="48" y2="52" gradientUnits="userSpaceOnUse">
			<stop offset="0" stop-color="#ffffff" />
			<stop offset="1" stop-color="#eff6ff" />
		</linearGradient>
	</defs>
	<rect width="64" height="64" rx="16" fill="url(#{id}-bg)" />
	<rect width="64" height="64" rx="16" fill="url(#{id}-glow)" />
	<rect
		x="0.75"
		y="0.75"
		width="62.5"
		height="62.5"
		rx="15.25"
		stroke="#ffffff"
		stroke-opacity="0.14"
		stroke-width="1.5"
	/>
	<rect
		x="11"
		y="15"
		width="30"
		height="36"
		rx="6"
		transform="rotate(-9 26 33)"
		fill="url(#{id}-back)"
		fill-opacity="0.92"
	/>
	<path
		d="M17 19.5C17 15.9101 19.9101 13 23.5 13H39L50 24V45.5C50 49.0899 47.0899 52 43.5 52H23.5C19.9101 52 17 49.0899 17 45.5V19.5Z"
		fill="url(#{id}-paper)"
	/>
	<path d="M39 13L50 24H43C40.7909 24 39 22.2091 39 20V13Z" fill="#bfdbfe" />
	<rect x="23" y="23.5" width="12.5" height="3.6" rx="1.8" fill="#2563eb" />
	<rect x="23" y="31" width="21" height="3.2" rx="1.6" fill="#cbd5e1" />
	<path d="M29.5 42.5H37.5" stroke="#94a3b8" stroke-width="2.6" stroke-linecap="round" />
	<circle cx="26" cy="42.5" r="3.4" stroke="#2563eb" stroke-width="2.8" fill="none" />
	<circle cx="41" cy="42.5" r="4.1" fill="#f59e0b" />
</svg>
