<script lang="ts">
	// Shows the day's nudge as a browser notification (see notify.svelte.ts).
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { loadNotify, markNotified, notifiedOn, notify } from './notify.svelte.js';

	let { hour }: { hour: number } = $props();

	const localDay = () => new Date().toLocaleDateString('en-CA');

	async function check() {
		if (!notify.enabled || new Date().getHours() < hour || notifiedOn() === localDay()) return;
		markNotified(localDay());
		const res = await fetch(resolve('/(app)/reminders'));
		if (!res.ok) return;
		const { count, subject } = (await res.json()) as { count: number; subject: string };
		if (!count) return;
		const n = new Notification('Sketchroad', { body: subject, tag: 'sketchroad-daily' });
		n.onclick = () => {
			window.focus();
			void goto(resolve('/(app)/today'));
			n.close();
		};
	}

	onMount(() => {
		loadNotify();
		void check();
		const timer = setInterval(() => void check(), 60_000);
		return () => clearInterval(timer);
	});
</script>
