import { toast } from 'svelte-sonner';

/**
 * Calls one of the /ai endpoints. Errors become a toast and null, so callers
 * only handle the happy path. Nothing is saved by these calls.
 */
export async function askAi<T>(path: string, body: Record<string, unknown>): Promise<T | null> {
	try {
		const res = await fetch(path, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(body)
		});
		const data = (await res.json().catch(() => ({}))) as { message?: string };
		if (!res.ok) {
			toast.error(data.message ?? 'The AI request failed. Try again.');
			return null;
		}
		return data as T;
	} catch {
		toast.error('Could not reach the server.');
		return null;
	}
}
