import { describe, expect, it } from 'vitest';
import { highlight } from './highlight.js';
import { callToTry, runsAs, shellLines, shellToCopy } from './languages.js';
import { framePage } from './sandbox.js';

describe('languages', () => {
	it('knows what can run', () => {
		expect([runsAs('Python3'), runsAs('ts'), runsAs('cpp'), runsAs('constructor')]).toEqual([
			'py',
			'ts',
			null,
			null
		]);
	});
	it('suggests a call', () => {
		expect(callToTry('var twoSum = function(a, b) {\n}', 'js')).toBe('twoSum(…)');
		expect(callToTry('const f = (a: number) => a', 'ts')).toBe('f(…)');
		expect(callToTry('class Solution:\n    def __init__(self): 1\n    def go(self): 1', 'py')).toBe(
			'Solution().go(…)'
		);
		expect(callToTry('print(1)', 'py')).toBe('');
	});
	it('tells commands from what they said', () => {
		const s = '$ npm test\n3 passed\n$ git push \\\n  origin';
		expect(shellLines(s).map((l) => l.command)).toEqual([true, false, true, true]);
		expect(shellToCopy(s)).toBe('npm test\ngit push \\\n  origin');
		expect(shellToCopy('npm i\nnpm test')).toBe('npm i\nnpm test');
	});
});

describe('highlight', () => {
	it('never changes the code', () => {
		const code = 'const a = "x\\"y"; // no\n/* 1 */ `b\n${c}` \'open\n"""';
		for (const lang of ['js', 'python', 'sql', '', 'cpp'])
			expect(
				highlight(code, lang)
					.map((p) => p.v)
					.join('')
			).toBe(code);
	});
	it('marks what matters', () => {
		expect(highlight('return 1 # x', 'py').map((p) => p.k)).toEqual([
			'word',
			'',
			'number',
			'',
			'comment'
		]);
	});
});

describe('the sandbox', () => {
	it('lets JavaScript reach nothing', () => {
		const page = framePage('js', 'x</script><b>');
		expect(page).toContain("default-src 'none'");
		expect(page).toContain("connect-src 'none'");
		expect(page).not.toContain('https:');
		expect(page.match(/<\/script>/g)).toHaveLength(1);
	});
	it('lets Python reach only where it is loaded from', () => {
		expect(framePage('py', '').match(/https:\/\/[^\s;"]+/g)).toEqual([
			'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/',
			'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/'
		]);
	});
});
