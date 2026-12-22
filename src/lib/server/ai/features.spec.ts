import { describe, expect, it } from 'vitest';
import { toCaptureText } from './features.js';
import { parseCapture } from '#lib/capture/parse.js';

const slugs = new Set(['flat-hunt']);
const line = (o: Partial<Parameters<typeof toCaptureText>[0][number]>) => ({
	type: 'NOTE' as const,
	text: '',
	project: '',
	day: '',
	steps: [],
	...o
});

describe('AI capture → capture syntax', () => {
	it('writes types, projects, days and steps the parser reads back', () => {
		const text = toCaptureText(
			[
				line({
					type: 'TODO',
					text: 'Bring documents',
					project: 'flat-hunt',
					day: '2026-12-24',
					steps: ['passport', 'payslips']
				}),
				line({ type: 'LOOP', text: 'Is parking included', day: 'someday' }),
				line({ text: 'Landlord seems nice' })
			],
			slugs
		);
		const parsed = parseCapture(text, '2026-12-22');
		expect(parsed.map((p) => [p.type, p.body, p.project, p.day])).toEqual([
			['TODO', 'Bring documents', 'flat-hunt', '2026-12-24'],
			['LOOP', 'Is parking included', null, null],
			['NOTE', 'Landlord seems nice', null, undefined]
		]);
		expect(parsed[0].steps).toEqual(['passport', 'payslips']);
	});

	it('drops unknown projects, bad days and empty lines rather than trusting them', () => {
		const text = toCaptureText(
			[line({ text: 'x', project: 'not-mine', day: '2026-02-30' }), line({ text: '   ' })],
			slugs
		);
		expect(text).toBe('x');
	});

	it('only to-dos get steps', () => {
		expect(toCaptureText([line({ text: 'note', steps: ['a'] })], slugs)).toBe('note');
	});
});
