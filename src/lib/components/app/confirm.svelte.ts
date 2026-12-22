// One confirmation dialog for the whole app: `if (await confirm({ ... })) ...`
// The dialog itself is <ConfirmHost /> in the root layout.

export type ConfirmOptions = {
	title: string;
	description?: string;
	confirmLabel?: string;
	cancelLabel?: string;
	/** red confirm button, for deleting and other things that can't be undone */
	destructive?: boolean;
};

type Pending = ConfirmOptions & { answer: (yes: boolean) => void };

let pending = $state<Pending | null>(null);

export const confirmState = {
	get current() {
		return pending;
	},
	answer(yes: boolean) {
		pending?.answer(yes);
		pending = null;
	}
};

export function confirm(options: ConfirmOptions): Promise<boolean> {
	pending?.answer(false);
	return new Promise((answer) => (pending = { ...options, answer }));
}
