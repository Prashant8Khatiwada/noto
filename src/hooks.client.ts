import type { HandleClientError } from '@sveltejs/kit/hooks';

// Crashes in the browser are reported to /errors (message, stack and route only)
// and the error page shows their reference.
export const handleError: HandleClientError = ({ kind, error, event }) => {
	if (kind !== 'unknown') return;
	const e = error instanceof Error ? error : new Error(String(error));
	const ref = Math.random().toString(36).slice(2, 10);
	try {
		const body = JSON.stringify({
			ref,
			message: (e.message || 'Unknown error').slice(0, 2000),
			stack: e.stack?.slice(0, 8000),
			route: event.route.id ?? event.url.pathname
		});
		navigator.sendBeacon('/errors', new Blob([body], { type: 'application/json' }));
	} catch {
		// reporting is best effort
	}
	return { message: 'Something went wrong in the page.', ref };
};
