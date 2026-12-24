import { expect, it } from 'vitest';
import { safeNext } from './next.js';

it('only leads somewhere in this app', () => {
	expect(safeNext('/roadmap/add?from=a-b')).toBe('/roadmap/add?from=a-b');
	for (const bad of [null, '', 'x', '//evil.com', '/\\evil.com', '/\t/evil.com', '/.//evil.com'])
		expect(safeNext(bad)).toBeNull();
	expect(safeNext('https://evil.com/a')).toBeNull();
});
