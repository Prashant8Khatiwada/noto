import type { Reached } from '#lib/journal.js';

/** The stop someone just got to, shown by Moment until they choose how to go on. */
export const moment = $state({ open: false, stop: null as Reached | null });

/** Opens it when what an action gave back says a stop was reached. */
export function celebrate(data: Record<string, unknown> | undefined): boolean {
	const stop = data?.reached as Reached | null | undefined;
	if (!stop) return false;
	moment.stop = stop;
	moment.open = true;
	return true;
}
