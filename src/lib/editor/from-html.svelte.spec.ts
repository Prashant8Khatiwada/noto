import { describe, expect, it } from 'vitest';
import { placesOf, splitDocument } from '#lib/docs.js';
import { getSchema } from '@tiptap/core';
import { docToText, textToDoc } from './doc.js';
import { shownSize } from '#lib/components/items/upload.js';
import { extensions } from './extensions.js';
import { articleFrom, markdownFromHtml } from './from-html.js';

describe('what is copied from a web page', () => {
	it('keeps a page of documentation as it was', () => {
		const md = markdownFromHtml(`<meta charset="utf-8"><section>
			<h2>3.1.3. Lists<a class="headerlink" href="https://docs.python.org/#lists">¶</a></h2>
			<p>Python knows a number of <em>compound</em> types, see
			   <a href="https://docs.python.org/3/x.html"><code>list</code></a>.</p>
			<div class="highlight-python3 notranslate"><div class="highlight"><button>Copy</button><pre><span></span>&gt;&gt;&gt; squares = [1, 4]
<span>&gt;&gt;&gt; </span>squares
[1, 4]
</pre></div></div>
			<ul><li><p>one</p><ul><li>inner</li></ul></li><li>two</li></ul>
			<table><tr><th>Name</th><th>Means</th></tr><tr><td><code>a|b</code></td><td>either</td></tr></table>
			<script>alert(1)</script></section>`);
		expect(md).toBe(
			[
				'## 3.1.3. Lists',
				'Python knows a number of *compound* types, see [`list`](https://docs.python.org/3/x.html).',
				'```python\n>>> squares = [1, 4]\n>>> squares\n[1, 4]\n```',
				'- one\n  - inner\n- two',
				'| Name | Means |\n|---|---|\n| `a\\|b` | either |'
			].join('\n\n')
		);
		// and the writing box gives back what it was given
		expect(docToText(textToDoc(md!))).toBe(md);
	});
	it('reads code whose lines are blocks', () => {
		expect(
			markdownFromHtml(
				'<pre class="language-js"><code><div>let a</div><div>let b</div></code></pre>'
			)
		).toBe('```js\nlet a\nlet b\n```');
	});
	it('does not take Google Docs for bold', () => {
		expect(markdownFromHtml('<b style="font-weight:normal"><p>One</p><p><b>Two</b></p></b>')).toBe(
			'One\n\n**Two**'
		);
	});
	it('keeps pictures, also without a description, but not pixels', () => {
		expect(
			markdownFromHtml(
				`<p>a</p><img src="https://a.example/x_(1).png"><p>b <img src="https://a.example/e.png" alt="🎉" width="20"></p>
				<img src="https://a.example/p.gif" width="1" height="1"><img src="data:image/gif;base64,R0" data-src="https://a.example/late.png" alt="Late">`
			)
		).toBe(
			'a\n\n![Picture](https://a.example/x_%281%29.png)\n\nb 🎉\n\n![Late](https://a.example/late.png)'
		);
	});
	it('keeps the size pictures were shown at', () => {
		const at = 'https://a.example/a.png';
		const asked = (img: string) =>
			/"(.*)"/.exec(markdownFromHtml(`<p>a</p><img src="${at}" ${img}>`)!)?.[1] ?? '';
		const size = (img: string, w: number, h: number) => Object.values(shownSize(asked(img), w, h));
		// a face, and a cover that is cut: the attributes are the size of the file
		const face = 'width="1828" height="2560" style="width:48px;height:48px;object-fit:cover"';
		expect(size(face, 1828, 2560)).toEqual([48, 48]);
		const cover = 'width="600" height="400" style="width:848px;height:auto;max-height:640px"';
		expect(size(cover, 1000, 1500)).toEqual([848, 640]);
		expect(size('width="300"', 572, 646)).toEqual([300, 339]);
		expect(size('style="max-height:100px"', 400, 200)).toEqual([200, 100]);
		expect(size('style="width:200px;height:200px;object-fit:contain"', 400, 200)).toEqual([
			200, 100
		]);
		expect(size('', 1127, 294)).toEqual([1127, 294]);

		const md = 'a ![Face](/files/0b8f3c52-3c1e-4c57-9a43-111111111111 "48x48") b';
		expect(docToText(textToDoc(md))).toBe(md);
	});
	it('makes only what the editor takes', () => {
		const md =
			'[`list`](https://a.example/x) **`bold`** *`a`* [https://b.example](https://b.example/y) **a __b__ c** [**`all`**](https://c.example)';
		const doc = getSchema(extensions(() => '')).nodeFromJSON(textToDoc(md));
		expect(() => doc.check()).not.toThrow();
	});
	it('leaves plain things alone', () => {
		expect(markdownFromHtml('<span>Just words</span>')).toBeNull();
		expect(markdownFromHtml('<pre># A file</pre>', '# A file')).toBeNull();
		expect(markdownFromHtml('<p data-pm-slice="0 0 []">a</p><p>b</p>')).toBeNull();
	});
	it('keeps copied links to its own headings inside', () => {
		const at = 'https://docs.example.com/py';
		const md = markdownFromHtml(
			`<h1>Python</h1><ul><li><a href="${at}#s1">Lists</a></li><li><a href="${at}#s2">More</a></li><li><a href="https://b.example/#s1">Other</a></li></ul>
			<section id="s1"><h2><a href="${at}#s1">Lists</a></h2><p>a</p></section><h2 id="s2">Lists</h2><p>b</p>`
		)!;
		expect(md).toContain('- [Lists](#lists)\n- [More](#lists-1)\n- [Other](https://b.example/#s1)');
		expect(md).toContain('## Lists\n\na');
		expect(docToText(textToDoc(md))).toBe(md);
	});
	it('drops addresses that are not web pages', () => {
		expect(markdownFromHtml('<p><a href="javascript:x()">a</a></p><p>b</p>')).toBe('a\n\nb');
	});
});

describe('articleFrom', () => {
	const words = 'A list keeps things in order, and you can change it later. '.repeat(8);
	it('finds the article, without what is around it', () => {
		const md = articleFrom(
			`<nav>Menu</nav><main><p>A notice</p><article><p>Back</p><h1>Lists</h1><p>${words}<a href="../tuples">Tuples</a> <a href="#top">Top</a></p>
			<img src="/a.png" alt="A list"><a href="/b"><img src="/b.png" alt="Badge"></a><aside><a href="/x">Read this next</a></aside><footer>Help</footer></article></main>`,
			'https://docs.example.com/py/lists'
		)!;
		expect(md.startsWith('# Lists')).toBe(true);
		expect(md).toContain('[Tuples](https://docs.example.com/tuples) Top');
		expect(md).toContain('![A list](https://docs.example.com/a.png)');
		expect(md).toContain('![Badge](https://docs.example.com/b.png)');
		expect(md).not.toMatch(/Menu|notice|Back|next|Help/);
	});
	it('leads from its contents to its headings', () => {
		const md = articleFrom(
			`<main><h1 id="t">Guide</h1><ul><li><a href="#one">Setting up</a></li><li><a href="/guide/#two">Using it</a></li><li><a href="#user">Readme</a></li><li><a href="#by-script">By script</a></li><li><a href="#in">Inside</a></li><li><a href="#gone">Gone</a></li></ul>
			<span id="one"></span><h2>1. Set up</h2><p>${words}</p><section id="two"><h2>Use <code>it</code><a href="#two">#</a></h2><p id="in">${words}</p></section>
			<div><h2>Read me</h2><a id="user-content-user" class="anchor" href="#user"></a></div><h2>By script</h2><p>${words}</p></main>`,
			'https://a.example/guide'
		)!;
		expect(md).toContain('[Setting up](#1-set-up)');
		expect(md).toContain('[Using it](#use-it)');
		expect(md).toContain('[Readme](#read-me)');
		expect(md).toContain('[By script](#by-script)');
		expect(md).toContain('[Inside](#use-it)');
		expect(md).toContain('- Gone');
		const { text } = splitDocument(md);
		const find = placesOf(text);
		for (const [, href] of text.matchAll(/\]\((#[^)]+)\)/g)) expect(find(href)).toBeDefined();
	});
	it('says so when there is nothing to read', () => {
		expect(articleFrom('<div id="root"></div>', 'https://a.example')).toBeNull();
		expect(
			articleFrom(
				`<body>${'<a href="/x">A link to somewhere</a> '.repeat(40)}`,
				'https://a.example'
			)
		).toBeNull();
	});
	it('drops scripts and addresses that run something', () => {
		const md = articleFrom(
			`<main><h1>T</h1><p>${words}<a href="javascript:alert(1)">x</a><script>alert(1)</script></p></main>`,
			'https://a.example'
		);
		expect(md).not.toMatch(/alert/);
	});
});
