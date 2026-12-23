// Where sticky notes are on this screen: the strip open or closed, and the notes
// dragged off it. Kept in this browser, since every screen has its own room.
import { ui } from '#lib/components/app/ui-state.svelte.js';

const OPEN = 'noto:notes-open';
const STUCK = 'noto:notes-stuck';
export const NOTE_WIDTH = 256;

type Stuck = { id: string; x: number; y: number };
export const sticky = $state({ stuck: [] as Stuck[], dragging: null as string | null });

export function loadSticky() {
	try {
		const saved: unknown = JSON.parse(localStorage.getItem(STUCK) ?? '[]');
		if (Array.isArray(saved))
			sticky.stuck = (saved as Stuck[]).filter(
				(s) => typeof s?.id === 'string' && Number.isFinite(s.x) && Number.isFinite(s.y)
			);
	} catch {
		// unreadable: start with none
	}
	// beside the page there's room to leave it open; over the page (small screens) there isn't
	return localStorage.getItem(OPEN) === '1' && matchMedia('(min-width: 80rem)').matches;
}

const save = () => localStorage.setItem(STUCK, JSON.stringify(sticky.stuck));
export const saveOpen = (open: boolean) => localStorage.setItem(OPEN, open ? '1' : '0');

/** Puts a note on the page, on top of the others. */
function place(id: string, x: number, y: number) {
	const at = {
		id,
		x: Math.round(Math.max(0, Math.min(x, innerWidth - NOTE_WIDTH))),
		y: Math.round(Math.max(0, Math.min(y, innerHeight - 80)))
	};
	const i = sticky.stuck.findIndex((s) => s.id === id);
	if (i >= 0 && i === sticky.stuck.length - 1) sticky.stuck[i] = at;
	else sticky.stuck = [...sticky.stuck.filter((s) => s.id !== id), at];
}

export function stick(id: string) {
	const n = sticky.stuck.length % 6;
	place(id, innerWidth - NOTE_WIDTH - (ui.notes ? 320 : 40) - n * 28, 120 + n * 36);
	save();
}

export function unstick(id: string) {
	sticky.stuck = sticky.stuck.filter((s) => s.id !== id);
	save();
}

/** Drags a note by its top edge; dropped on the strip, it goes back there. */
export function startDrag(e: PointerEvent, id: string, card: HTMLElement) {
	if (e.button !== 0 || !matchMedia('(min-width: 48rem)').matches) return;
	const r = card.getBoundingClientRect();
	const dx = e.clientX - r.left;
	const dy = e.clientY - r.top;
	const from = { x: e.clientX, y: e.clientY };
	const strip = document.getElementById('sticky-strip');

	// on window: the card is drawn anew when it leaves the strip
	function move(m: PointerEvent) {
		if (!sticky.dragging && Math.hypot(m.clientX - from.x, m.clientY - from.y) < 5) return;
		sticky.dragging = id;
		place(id, m.clientX - dx, m.clientY - dy);
	}
	function end(u: PointerEvent) {
		window.removeEventListener('pointermove', move);
		window.removeEventListener('pointerup', end);
		window.removeEventListener('pointercancel', end);
		if (!sticky.dragging) return;
		sticky.dragging = null;
		if (strip && u.clientX > strip.getBoundingClientRect().left) unstick(id);
		else save();
	}
	e.preventDefault(); // no text selection while dragging
	window.addEventListener('pointermove', move);
	window.addEventListener('pointerup', end);
	window.addEventListener('pointercancel', end);
}
