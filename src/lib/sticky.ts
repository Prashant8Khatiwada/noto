// Sticky notes: the colours a note's paper can have. Stored in Item.color.
export const STICKY_COLORS = ['yellow', 'pink', 'blue', 'green', 'violet'] as const;
export type StickyColor = (typeof STICKY_COLORS)[number];

export const stickyColor = (value: string | null | undefined): StickyColor =>
	STICKY_COLORS.find((c) => c === value) ?? 'yellow';
