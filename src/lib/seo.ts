// What search engines read about a page besides its words.

/** Facts as JSON-LD, for the head. A title may hold anything, so "<" can't end the script. */
export const jsonLd = (facts: object) =>
	`<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...facts }).replace(/</g, '\\u003c')}</script>`;

/** The start of a text written in Markdown, as one plain line of what a result shows. */
export function firstWords(markdown: string, most = 155): string {
	const plain = markdown
		.replace(/!\[[^\]]*\]\([^)]*\)/g, '')
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/^\s*(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
		.replace(/[*_`~]{1,3}(\S[^*_`~]*)[*_`~]{1,3}/g, '$1')
		.replace(/\s+/g, ' ')
		.trim();
	if (plain.length <= most) return plain;
	return `${plain.slice(0, most).replace(/\s+\S*$/, '')}…`;
}
