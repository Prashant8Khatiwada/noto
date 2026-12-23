// Where sticky notes are on this screen: the board at the right, open or put away
// and how wide, and the notes stuck on the screen. Kept in this browser, since every screen has its own room.
import { noteNumber } from '#lib/sticky.js';
import { ui } from '#lib/components/app/ui-state.svelte.js';

const OPEN = 'noto:notes-open';
const STUCK = 'noto:notes-stuck';
const WIDTH = 'noto:notes-width';
export const NOTE_WIDTH = 232;
export const BOARD = { min: 300, narrow: 340, usual: 520, max: 1040 };

type Stuck = { id: string; x: number; y: number; w?: number; h?: number; rolled?: boolean };
export const sticky = $state({
	stuck: [] as Stuck[],
	dragging: null as string | null,
	/** the board's width */
	width: BOARD.usual
});

/** Where a dragged note would go if let go now: a place in the sidebar, or back on the board. */
export const drop = $state({ over: null as HTMLElement | null, board: false });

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
	// until you choose: two columns where there's room for them, else one
	const usual = innerWidth >= 1680 ? BOARD.usual : BOARD.narrow;
	sticky.width = fit(Number(localStorage.getItem(WIDTH)) || usual);
	// beside the page there's room to leave it out; on a phone it covers it
	return localStorage.getItem(OPEN) === '1' && matchMedia('(min-width: 48rem)').matches;
}

/** A small tilt of its own for each note, always the same one. */
export const tilt = (id: string) => ((noteNumber(id) % 9) - 4) * 0.55;

const save = () => localStorage.setItem(STUCK, JSON.stringify(sticky.stuck));
const fit = (w: number) =>
	Math.round(Math.max(BOARD.min, Math.min(w, BOARD.max, innerWidth - 120)));
export function setWidth(w: number) {
	sticky.width = fit(w);
	localStorage.setItem(WIDTH, `${sticky.width}`);
}
export const saveOpen = (open: boolean) => localStorage.setItem(OPEN, open ? '1' : '0');

/** Puts a note on the page, on top of the others. */
function place(id: string, x: number, y: number) {
	const size = sticky.stuck.find((s) => s.id === id);
	const at = {
		...size,
		id,
		x: Math.round(Math.max(0, Math.min(x, innerWidth - (size?.w ?? NOTE_WIDTH)))),
		y: Math.round(Math.max(0, Math.min(y, innerHeight - 80)))
	};
	const i = sticky.stuck.findIndex((s) => s.id === id);
	if (i >= 0 && i === sticky.stuck.length - 1) sticky.stuck[i] = at;
	else sticky.stuck = [...sticky.stuck.filter((s) => s.id !== id), at];
}

/** Clicking a stuck note puts it on top of the other ones. */
export function toFront(id: string) {
	const s = sticky.stuck.find((x) => x.id === id);
	if (!s || sticky.stuck.at(-1) === s) return;
	sticky.stuck = [...sticky.stuck.filter((x) => x !== s), s];
	save();
}

export function stick(id: string) {
	const n = sticky.stuck.length % 6;
	const board = ui.notes ? sticky.width : 0;
	place(id, innerWidth - board - NOTE_WIDTH - 40 - n * 28, 120 + n * 36);
	save();
}

export function unstick(id: string) {
	sticky.stuck = sticky.stuck.filter((s) => s.id !== id);
	save();
}

/** Rolled up, only a stuck note's first line shows. */
export function roll(id: string) {
	sticky.stuck = sticky.stuck.map((s) => (s.id === id ? { ...s, rolled: !s.rolled } : s));
	save();
}

/** Follows the pointer until it's let go. On window: the card is drawn anew when it leaves the board. */
export function follow(
	move: (e: PointerEvent) => void,
	end: (e: PointerEvent, cancelled: boolean) => void
) {
	const stop = new AbortController();
	const on = { signal: stop.signal };
	window.addEventListener('pointermove', move, on);
	for (const type of ['pointerup', 'pointercancel'] as const)
		window.addEventListener(
			type,
			(e) => {
				stop.abort();
				end(e, type === 'pointercancel');
			},
			on
		);
}

/**
 * Drags a note, held anywhere on the paper. Let go over the board it's back
 * there; on a project or Open loops in the sidebar, `ondrop` gets that place.
 */
export function startDrag(
	e: PointerEvent,
	id: string,
	card: HTMLElement,
	ondrop: (place: HTMLElement) => void
) {
	if (e.button !== 0 || !matchMedia('(min-width: 48rem)').matches) return;
	const r = card.getBoundingClientRect();
	const dx = e.clientX - r.left;
	const dy = e.clientY - r.top;
	const before = sticky.stuck.find((s) => s.id === id);

	follow(
		(m) => {
			if (!sticky.dragging) {
				if (Math.hypot(m.clientX - e.clientX, m.clientY - e.clientY) < 5) return;
				getSelection()?.removeAllRanges();
				document.documentElement.classList.add('dragging-note');
			}
			sticky.dragging = id;
			place(id, m.clientX - dx, m.clientY - dy);
			drop.board = ui.notes && m.clientX > innerWidth - sticky.width;
			drop.over =
				document
					.elementsFromPoint(m.clientX, m.clientY)
					.map((el) => el.closest<HTMLElement>('[data-note-drop]'))
					.find(Boolean) ?? null;
		},
		(_, cancelled) => {
			if (!sticky.dragging) return;
			const { over: place, board } = drop;
			drop.over = null;
			drop.board = false;
			document.documentElement.classList.remove('dragging-note');
			// the click that ends a drag is not a click on the note
			const swallow = (c: MouseEvent) => c.stopPropagation();
			window.addEventListener('click', swallow, { capture: true });
			setTimeout(() => {
				window.removeEventListener('click', swallow, { capture: true });
				sticky.dragging = null;
			});
			if (place && !cancelled) {
				// back where it was, in case it can't be moved there
				sticky.stuck = [
					...sticky.stuck.filter((s) => s.id !== id),
					...(before ? [{ ...before }] : [])
				];
				save();
				ondrop(place);
			} else if (board) unstick(id);
			else save();
		}
	);
}

/** Pulls a stuck note bigger or smaller by its corner. */
export function startResize(e: PointerEvent, id: string, card: HTMLElement) {
	if (e.button !== 0) return;
	e.preventDefault();
	const w = card.offsetWidth;
	const h = card.offsetHeight;
	follow((m) => {
		sticky.stuck = sticky.stuck.map((s) =>
			s.id === id
				? {
						...s,
						w: Math.round(Math.max(180, Math.min(560, w + m.clientX - e.clientX))),
						h: Math.round(Math.max(120, Math.min(innerHeight - 40, h + m.clientY - e.clientY)))
					}
				: s
		);
	}, save);
}
