/** The line of a longer text that has the word searched for, as it reads without Markdown. */
export function matchLine(text: string, q: string): string {
	const needle = q.toLowerCase();
	const line = text.split('\n').find((l) => l.toLowerCase().includes(needle)) ?? '';
	const plain = line
		.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/^\s*(?:[-*#>]+|\d+[.)])\s+(?:\[[ x]?\]\s+)?/i, '')
		.trim();
	// far into a long line: from a little before the word
	const at = plain.toLowerCase().indexOf(needle);
	return at > 60 ? `…${plain.slice(at - 30, at + 200)}` : plain.slice(0, 230);
}
