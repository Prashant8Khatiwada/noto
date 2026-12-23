// Sticky notes: the colours a note's paper can have. Stored in Item.color.
export const STICKY_COLORS = ['yellow', 'pink', 'blue', 'green', 'violet'] as const;
export type StickyColor = (typeof STICKY_COLORS)[number];

export const stickyColor = (value: string | null | undefined): StickyColor =>
	STICKY_COLORS.find((c) => c === value) ?? 'yellow';

/** A steady number from a note's id, for its tilt and, if none was picked, its colour. */
export function noteNumber(id: string) {
	let h = 0;
	for (const c of id) h = (h * 31 + c.charCodeAt(0)) % 9973;
	return h;
}

/** The colour picked for a note; one never given a colour gets its own, always the same. */
export const noteColor = (id: string, value: string | null | undefined): StickyColor =>
	value ? stickyColor(value) : STICKY_COLORS[noteNumber(id) % STICKY_COLORS.length];

export const nextColor = (c: StickyColor): StickyColor =>
	STICKY_COLORS[(STICKY_COLORS.indexOf(c) + 1) % STICKY_COLORS.length];
