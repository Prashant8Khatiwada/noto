type Toast = { id: number; message: string; tone: 'success' | 'error' };

let nextId = 1;
export const toasts = $state<Toast[]>([]);

function push(message: string, tone: Toast['tone']) {
	const id = nextId++;
	toasts.push({ id, message, tone });
	setTimeout(() => dismiss(id), 3500);
}

export function dismiss(id: number) {
	const i = toasts.findIndex((t) => t.id === id);
	if (i !== -1) toasts.splice(i, 1);
}

export const toast = {
	success: (message: string) => push(message, 'success'),
	error: (message: string) => push(message, 'error')
};
