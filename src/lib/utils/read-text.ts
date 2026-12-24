/** A text file as text: UTF-8, or UTF-16 as Windows' Notepad writes it. Null if it isn't text. */
export function readText(bytes: Uint8Array): string | null {
	const utf16 =
		bytes[0] === 0xff && bytes[1] === 0xfe
			? 'utf-16le'
			: bytes[0] === 0xfe && bytes[1] === 0xff
				? 'utf-16be'
				: null;
	const text = new TextDecoder(utf16 ?? 'utf-8').decode(bytes);
	if (text.includes('\0')) return null;
	return text.replace(/\r\n?/g, '\n').trim();
}
