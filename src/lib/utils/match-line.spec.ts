import { describe, expect, it } from 'vitest';
import { matchLine } from './match-line.js';

describe('the line a match is in', () => {
	it('reads without its Markdown', () => {
		expect(matchLine('# One\n- [ ] Bring the **zebra**\nTwo', 'ZEBRA')).toBe('Bring the **zebra**');
		expect(matchLine('See [the zebra page](https://x.test)', 'zebra')).toBe('See the zebra page');
	});
	it('starts close to the word in a long line', () => {
		const line = matchLine(`${'word '.repeat(40)}zebra after`, 'zebra');
		expect(line.startsWith('…')).toBe(true);
		expect(line.indexOf('zebra')).toBeLessThan(40);
	});
	it('is empty when only an address matched', () => {
		expect(matchLine('nothing here', 'zebra')).toBe('');
	});
});
