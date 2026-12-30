<script lang="ts">
	// The top of pages that people without an account can read.
	import { resolve } from '$app/paths';
	import ThemeToggle from '#lib/components/app/ThemeToggle.svelte';
	import Logo from '#lib/components/app/Logo.svelte';
	import { Button } from '#lib/components/ui/button/index.js';

	let { signedIn }: { signedIn: boolean } = $props();
</script>

<header
	class="sticky top-0 z-10 flex h-14 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur sm:px-6 lg:px-10"
>
	<a
		href={resolve('/')}
		class="flex items-center gap-2.5 rounded-md outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
	>
		<Logo name />
	</a>
	<span class="ml-auto flex items-center gap-2">
		<Button
			href={resolve('/explore')}
			variant="ghost"
			size="sm"
			class="text-muted-foreground max-sm:hidden"
		>
			Explore
		</Button>
		<Button
			href={signedIn ? resolve('/(app)/guide') : resolve('/tour')}
			variant="ghost"
			size="sm"
			class="text-muted-foreground max-sm:hidden"
		>
			How to use it
		</Button>
		<span class="max-[359px]:hidden"><ThemeToggle /></span>
		{#if signedIn}
			<Button href={resolve('/(app)/today')} variant="outline" size="sm">
				<span>
					Open <span class="max-sm:hidden">Sketchroad</span><span class="sm:hidden">it</span>
				</span>
			</Button>
		{:else}
			<Button href={resolve('/(auth)/login')} variant="ghost" size="sm">Log in</Button>
			<Button href={resolve('/(auth)/register')} size="sm">
				<span>
					Try <span class="max-sm:hidden">Sketchroad</span><span class="sm:hidden">it</span>
				</span>
			</Button>
		{/if}
	</span>
</header>
