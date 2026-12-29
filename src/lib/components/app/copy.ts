import { toast } from 'svelte-sonner';

/** Puts a text on the clipboard and says so. One that still has to be fetched is a promise:
 * the browser is asked at once, as Safari only allows it right after a click. */
export async function copyText(text: string | Promise<string>, said = 'Copied') {
	try {
		if (typeof text === 'string') await navigator.clipboard.writeText(text);
		else {
			const blob = text.then((t) => new Blob([t], { type: 'text/plain' }));
			await navigator.clipboard.write([new ClipboardItem({ 'text/plain': blob })]);
		}
		toast.success(said);
	} catch {
		toast.error('That could not be copied. Try again.');
	}
}
