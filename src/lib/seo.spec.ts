import { describe, expect, it } from 'vitest';
import { firstWords, jsonLd } from './seo.js';

describe('jsonLd', () => {
	it('can’t be ended by what someone wrote', () => {
		const html = jsonLd({ name: '</script><script>alert(1)</script>' });
		expect(html.match(/<\/?script/g)).toHaveLength(2);
		const inside = html.slice(html.indexOf('>') + 1, html.lastIndexOf('<'));
		expect((JSON.parse(inside) as { name: string }).name).toContain('</script>');
	});
});

describe('firstWords', () => {
	it('leaves the words of Markdown', () => {
		expect(firstWords('## Why\n\nRead **this** [guide](https://a.b), ![x](/f)\n- slowly')).toBe(
			'Why Read this guide, slowly'
		);
	});
	it('ends at a word', () => {
		const cut = firstWords('word '.repeat(80));
		expect(cut).toMatch(/word…$/);
		expect(cut.length).toBeLessThan(157);
	});
});
