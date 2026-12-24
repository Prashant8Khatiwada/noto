/** JSON sent in a form field; null if it isn't any. */
export function jsonField(value: FormDataEntryValue | null): unknown {
	try {
		return typeof value === 'string' ? JSON.parse(value) : null;
	} catch {
		return null;
	}
}
