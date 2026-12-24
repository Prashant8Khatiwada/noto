<script lang="ts" module>
	import { tv } from 'tailwind-variants';

	// One look for every popup. On phones, modals and panels open as a bottom sheet.
	export const dialogPanel = tv({
		base: 'fixed z-50 flex flex-col gap-5 bg-popover text-sm text-popover-foreground shadow-2xl ring-1 ring-foreground/10 outline-none duration-200 data-open:animate-in data-open:fade-in-0 data-closed:animate-out data-closed:fade-out-0',
		variants: {
			variant: {
				modal:
					'inset-x-0 bottom-0 max-h-[92dvh] overflow-y-auto rounded-t-2xl p-6 has-data-[slot=dialog-body]:overflow-hidden pb-[max(1.5rem,env(safe-area-inset-bottom))] max-sm:data-open:slide-in-from-bottom max-sm:data-closed:slide-out-to-bottom sm:inset-x-auto sm:top-1/2 sm:bottom-auto sm:left-1/2 sm:max-h-[85dvh] sm:w-full sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:pb-6 sm:data-open:zoom-in-95 sm:data-closed:zoom-out-95',
				panel:
					'inset-x-0 bottom-0 max-h-[85dvh] overflow-hidden rounded-t-2xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] max-sm:data-open:slide-in-from-bottom max-sm:data-closed:slide-out-to-bottom sm:inset-x-auto sm:top-4 sm:right-4 sm:bottom-auto sm:max-h-[calc(100dvh-2rem)] sm:w-[28rem] sm:rounded-2xl sm:pb-5 sm:data-open:slide-in-from-right-4 sm:data-closed:slide-out-to-right-4',
				drawer:
					'inset-y-0 left-0 w-72 max-w-[85vw] gap-0 rounded-r-2xl p-0 data-open:slide-in-from-left data-closed:slide-out-to-left'
			},
			size: {
				sm: 'sm:max-w-sm',
				default: 'sm:max-w-lg',
				lg: 'sm:max-w-2xl',
				xl: 'sm:max-w-4xl'
			}
		},
		compoundVariants: [
			{
				variant: 'panel',
				size: ['sm', 'default', 'lg', 'xl'],
				class: 'sm:max-w-[calc(100vw-2rem)]'
			},
			{ variant: 'drawer', size: ['sm', 'default', 'lg', 'xl'], class: 'sm:max-w-[85vw]' }
		],
		defaultVariants: { variant: 'modal', size: 'default' }
	});
</script>

<script lang="ts">
	import { Dialog as DialogPrimitive } from 'bits-ui';
	import XIcon from '@lucide/svelte/icons/x';
	import { Button } from '#lib/components/ui/button/index.js';
	import { cn, type WithoutChildrenOrChild } from '#lib/utils.js';
	import { sticky } from '#lib/components/items/sticky.svelte.js';
	import DialogOverlay from './dialog-overlay.svelte';
	import DialogPortal from './dialog-portal.svelte';
	import type { Snippet } from 'svelte';
	import type { ComponentProps } from 'svelte';

	let {
		ref = $bindable(null),
		class: className,
		portalProps,
		children,
		showCloseButton = true,
		variant = 'modal',
		size = 'default',
		onInteractOutside,
		...restProps
	}: WithoutChildrenOrChild<DialogPrimitive.ContentProps> & {
		portalProps?: WithoutChildrenOrChild<ComponentProps<typeof DialogPortal>>;
		children: Snippet;
		showCloseButton?: boolean;
		variant?: 'modal' | 'panel' | 'drawer';
		size?: 'sm' | 'default' | 'lg' | 'xl';
	} = $props();
</script>

<DialogPortal {...portalProps}>
	<DialogOverlay />
	<DialogPrimitive.Content
		bind:ref
		data-slot="dialog-content"
		data-variant={variant}
		class={cn(dialogPanel({ variant, size }), className)}
		trapFocus={!sticky.stuck.length}
		onInteractOutside={(e) => {
			// a sticky note lying on top: using it doesn't close what's under it
			if ((e.target as Element | null)?.closest?.('[data-sticky-note]')) e.preventDefault();
			else onInteractOutside?.(e);
		}}
		{...restProps}
	>
		{#if variant !== 'drawer'}
			<div
				class="mx-auto -mt-2 h-1 w-10 shrink-0 rounded-full bg-muted sm:hidden"
				aria-hidden="true"
			></div>
		{/if}
		{@render children?.()}
		{#if showCloseButton}
			<DialogPrimitive.Close data-slot="dialog-close">
				{#snippet child({ props })}
					<Button
						variant="ghost"
						class="absolute top-4 right-4 text-muted-foreground"
						size="icon-sm"
						{...props}
					>
						<XIcon />
						<span class="sr-only">Close</span>
					</Button>
				{/snippet}
			</DialogPrimitive.Close>
		{/if}
	</DialogPrimitive.Content>
</DialogPortal>
