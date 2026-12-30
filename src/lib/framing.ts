// Whether another site lets itself be shown inside this one, from the headers it sends.

/** `ours`: our own address, e.g. https://sketchroad.com */
export function mayFrame(
	headers: Record<string, string | string[] | undefined>,
	ours: string
): boolean {
	const all = (v: string | string[] | undefined) => (Array.isArray(v) ? v : v ? [v] : []);
	// every policy sent has to allow it; several may come in one header, with commas
	const policies = all(headers['content-security-policy'])
		.flatMap((v) => v.split(','))
		.flatMap((p) => /(?:^|;)\s*frame-ancestors(?=\s|;|$)([^;]*)/i.exec(p)?.[1] ?? []);
	// where there is one, browsers don't look at the older header
	if (policies.length)
		return policies.every((p) =>
			p
				.trim()
				.toLowerCase()
				.split(/\s+/)
				.some((s) => s === '*' || s === ours || s === new URL(ours).protocol)
		);
	return !all(headers['x-frame-options']).some((v) => v.trim() && !/^allowall$/i.test(v.trim()));
}

/** The address to show for a link: a video has a page of its own for being shown elsewhere. */
export function frameUrl(raw: string): string {
	const url = new URL(raw);
	const host = url.hostname.replace(/^(www|m)\./, '');
	const id =
		host === 'youtu.be'
			? url.pathname.slice(1)
			: host === 'youtube.com' && url.pathname === '/watch'
				? url.searchParams.get('v')
				: null;
	return id && /^[\w-]{6,20}$/.test(id) ? `https://www.youtube-nocookie.com/embed/${id}` : raw;
}
