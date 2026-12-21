/** Form values as strings (files dropped), for re-populating a form after fail(). */
export function formValues(fd: FormData): Record<string, string> {
	const values: Record<string, string> = {};
	for (const [key, value] of fd) if (typeof value === 'string') values[key] = value;
	return values;
}
