// What's copied from a web page, as Markdown: headings, lists, tables, links and code stay
// what they were. Read with DOMParser, which runs no scripts and loads nothing.

import { slugger, slugOf } from '#lib/docs.js';

const SKIP =
	'script,style,noscript,template,button,svg,nav,iframe,input,select,textarea,.headerlink,.anchor,[hidden]';
const BLOCK =
	'address,article,aside,blockquote,dd,details,div,dl,dt,figure,figcaption,footer,h1,h2,h3,h4,h5,h6,header,hr,li,main,ol,p,pre,section,summary,table,ul';

const isEl = (n: Node): n is HTMLElement => n.nodeType === Node.ELEMENT_NODE;
const squeeze = (s: string) => s.replace(/[\s\u200b]+/g, ' ');

function wrap(text: string, mark: string) {
	const [, lead, core, trail] = /^(\s*)(.*?)(\s*)$/s.exec(text)!;
	return core ? `${lead}${mark}${core}${mark}${trail}` : text;
}

/** The size a page asks for: width, height, the most of each, and how the picture fits in it. */
function askedSize(img: HTMLImageElement) {
	const { style } = img;
	const px = (v: string) => (/^[\d.]+px$/.test(v) ? Math.round(parseFloat(v)) : undefined);
	// the style goes before the attribute, which is often the size of the file
	const side = (a: 'width' | 'height') =>
		style[a] === 'auto'
			? undefined
			: (px(style[a]) ?? (Math.round(Number(img.getAttribute(a))) || undefined));
	const fit = /^(cover|contain)$/.test(style.objectFit) ? style.objectFit : undefined;
	return [side('width'), side('height'), px(style.maxWidth), px(style.maxHeight), fit] as const;
}

function inline(n: Node): string {
	if (n.nodeType === Node.TEXT_NODE) return squeeze(n.textContent ?? '');
	if (!isEl(n) || n.matches(SKIP)) return '';
	const inner = () => [...n.childNodes].map(inline).join('');
	switch (n.tagName) {
		case 'BR':
			return '\n';
		case 'CODE':
		case 'KBD':
		case 'SAMP':
		case 'TT': {
			const code = squeeze(n.textContent ?? '').trim();
			return !code ? '' : code.includes('`') ? `\`\` ${code} \`\`` : `\`${code}\``;
		}
		case 'B':
		case 'STRONG':
			// Google Docs wraps everything it copies in a <b> that isn't bold
			return /^(normal|400)$/.test(n.style.fontWeight) ? inner() : wrap(inner(), '**');
		case 'I':
		case 'EM':
			return wrap(inner(), '*');
		case 'S':
		case 'DEL':
			return wrap(inner(), '~~');
		case 'A': {
			const text = inner();
			const href = n.getAttribute('href') ?? '';
			if (/!\[[^\]]*\]\(/.test(text)) return text; // a picture that leads somewhere: the picture
			const label = text.trim().replace(/[[\]\n]/g, '');
			// an address with a space or a loose bracket in it wouldn't be read back
			if (!label || !/^(https?:\/\/[^\s<>"]+|#[^\s()<>"]+)$/i.test(href)) return text;
			const safe = href.replace(/\(/g, '%28').replace(/\)/g, '%29');
			return text.replace(text.trim(), () => `[${label}](${safe})`);
		}
		case 'IMG': {
			const alt = squeeze(n.getAttribute('alt') ?? '')
				.replace(/[[\]]/g, '')
				.trim();
			// an emoji or a counting pixel is no picture: what it says is enough
			const [w, h, ...more] = askedSize(n as HTMLImageElement);
			if ((w && w <= 32) || (h && h <= 32)) return alt;
			// one that wasn't scrolled to may still have its address put aside
			const src = [n.getAttribute('src'), n.getAttribute('data-src')].find((s) =>
				/^https?:\/\/[^\s<>"]+$/i.test(s ?? '')
			);
			if (!src) return '';
			const at = src.replace(/\(/g, '%28').replace(/\)/g, '%29');
			// copyPictures makes its real size of it, once it knows the picture
			const size = w || h || more.some(Boolean) ? ` "${[w, h, ...more].join()}"` : '';
			return `![${alt || 'Picture'}](${at}${size})`;
		}
		default:
			return inner();
	}
}
const line = (n: Node) => inline(n).replace(/\s+/g, ' ').trim();

const headingText = (h: Element) =>
	line(h)
		.replace(/\s*[¶#]$/, '')
		.replace(/^\*\*(.*)\*\*$/, '$1');

/**
 * Finds the heading a link inside the page leads to, as a link to it in the text (#lists).
 * A text has no other places to go to, so anything else leads to the heading it's under.
 */
function headingsOf(root: Element) {
	const all = [...root.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(
		(h) => !h.closest(`${SKIP},li,table`) && headingText(h)
	);
	const name = slugger();
	// the first h1 becomes the title, which is no longer in the text
	const title = all[0]?.tagName === 'H1' ? all[0] : null;
	const slugs = new Map(all.map((h) => [h, h === title ? '' : name(headingText(h))]));

	function headingAt(id: string) {
		const at = root.querySelector(`[id="${CSS.escape(id)}"], a[name="${CSS.escape(id)}"]`);
		if (!at) return undefined;
		const own = all.find((h) => h.contains(at) || at.contains(h));
		if (own) return own;
		// an empty mark is put right before its heading
		const next = at.nextElementSibling;
		if (!at.textContent.trim() && next && slugs.has(next)) return next;
		return all.findLast((h) => h.compareDocumentPosition(at) & Node.DOCUMENT_POSITION_FOLLOWING);
	}
	return (hash: string) => {
		let id = hash.replace(/^#/, '');
		try {
			id = decodeURIComponent(id);
		} catch {
			// a loose % in it: as it is
		}
		if (!id) return '';
		// GitHub puts a word before its ids; other sites only add them with their scripts
		const h =
			headingAt(id) ??
			headingAt(`user-content-${id}`) ??
			all.find((x) => slugs.get(x) === slugOf(id));
		const slug = h && slugs.get(h);
		return slug ? `#${slug}` : '';
	};
}
/** Makes a link lead to its heading, or takes its address away when there's nowhere to go. */
function leadTo(a: Element, to: string) {
	// a heading that links to itself, and the ¶ or # beside one, are no way anywhere
	if (to && !a.closest('h1,h2,h3,h4,h5,h6') && /[\p{L}\p{N}]/u.test(a.textContent))
		a.setAttribute('href', to);
	else a.removeAttribute('href');
}
const withoutHash = (url: string) => url.replace(/#.*$/, '').replace(/\/$/, '');

/** Copied links have their whole address: those to the page they were copied from stay in it. */
function keepInside(body: Element) {
	const find = headingsOf(body);
	const inside = [...body.querySelectorAll('a[href*="#"]')].flatMap((a) => {
		const href = a.getAttribute('href')!;
		const to = find(href.slice(href.indexOf('#')));
		return to || href.startsWith('#') ? [{ a, to, page: withoutHash(href) }] : [];
	});
	// which page that was isn't said: it's the one most of them lead to
	const times = new Map<string, number>();
	for (const { page } of inside) if (page) times.set(page, (times.get(page) ?? 0) + 1);
	const own = [...times].sort((x, y) => y[1] - x[1]).at(0)?.[0];
	for (const { a, to, page } of inside) if (!page || page === own) leadTo(a, to);
}

/** The language a site names in its classes: language-js, lang-js, highlight-python3… */
function language(pre: Element) {
	for (const el of [
		pre.querySelector('code'),
		pre,
		pre.parentElement,
		pre.parentElement?.parentElement
	]) {
		const m = /(?:^|\s)(?:language|lang|highlight(?:-source)?|brush:)-?\s?([a-z][\w+#]*)/i.exec(
			el?.getAttribute('class') ?? ''
		);
		const lang = (
			m?.[1] ??
			el?.getAttribute('data-lang') ??
			el?.getAttribute('data-language') ??
			''
		)
			.toLowerCase()
			.replace(/^(python3|pycon3?|ipython3?)$/, 'python');
		if (/^[a-z][\w+#]*$/.test(lang) && !/^(default|none|notranslate)$/.test(lang)) return lang;
	}
	return '';
}
function code(pre: Element) {
	const copy = pre.cloneNode(true) as Element;
	for (const el of copy.querySelectorAll(SKIP)) el.remove();
	for (const br of copy.querySelectorAll('br')) br.replaceWith('\n');
	// some sites put each line in a block of its own, without line breaks
	const rows = [...copy.querySelectorAll('div, .line, .token-line')];
	if (rows.length > 1 && !copy.textContent?.trim().includes('\n'))
		for (const r of rows) r.append('\n');
	const text = (copy.textContent ?? '').replace(/\u00a0/g, ' ').replace(/^\n+|\s+$/g, '');
	if (!text) return '';
	const longest = Math.max(2, ...[...text.matchAll(/`{3,}/g)].map((m) => m[0].length));
	const mark = '`'.repeat(longest + 1);
	return `${mark}${language(pre)}\n${text}\n${mark}`;
}

function table(t: HTMLTableElement) {
	const rows = [...t.rows]
		.map((r) => [...r.cells].map((c) => line(c).replace(/(?<!\\)\|/g, '\\|') || ' '))
		.filter((r, i) => !i || r.some((c) => c.trim()));
	const wide = Math.max(0, ...rows.map((r) => r.length));
	if (wide < 2) return rows.map((r) => r.join(' ')).join('\n\n');
	const row = (r: string[]) =>
		`| ${Array.from({ length: wide }, (_, i) => r[i] ?? ' ').join(' | ')} |`;
	// the way the editor writes it (editor/doc.ts), so that opening a note doesn't change it
	const rule = `|${Array<string>(wide).fill('---').join('|')}|`;
	return [row(rows[0]), rule, ...rows.slice(1).map(row)].join('\n');
}

function list(el: Element, depth: number): string {
	let n = Number(el.getAttribute('start') ?? 1);
	const out: string[] = [];
	for (const li of el.children) {
		if (/^(UL|OL)$/.test(li.tagName)) out.push(list(li, depth + 1));
		if (li.tagName !== 'LI') continue;
		const inner = [...li.querySelectorAll('ul, ol, pre, table')].filter(
			(x) => x.parentElement?.closest('ul, ol, pre, table') === el
		);
		const copy = li.cloneNode(true) as Element;
		for (const x of copy.querySelectorAll('ul, ol, pre, table')) x.remove();
		for (const x of copy.querySelectorAll(BLOCK)) x.append(' ');
		const box = li.querySelector<HTMLInputElement>('input[type=checkbox]');
		const ticked =
			box && box.closest('li') === li ? `[${box.hasAttribute('checked') ? 'x' : ' '}] ` : '';
		const mark = el.tagName === 'OL' ? `${n++}.` : '-';
		const text = line(copy);
		if (text) out.push(`${'  '.repeat(depth)}${mark} ${ticked}${text}`);
		for (const x of inner)
			out.push(
				x.tagName === 'PRE'
					? code(x)
					: x instanceof HTMLTableElement || x.tagName === 'TABLE'
						? `\n${table(x as HTMLTableElement)}\n`
						: list(x, depth + 1)
			);
	}
	return out.filter(Boolean).join('\n');
}

function blocks(root: Node): string[] {
	const out: string[] = [];
	let run = '';
	const end = () => {
		const text = run
			.split('\n')
			.map((l) => l.replace(/\s+/g, ' ').trim())
			.filter(Boolean)
			.join('\n');
		if (text) out.push(text);
		run = '';
	};
	for (const n of root.childNodes) {
		if (!isEl(n)) {
			run += inline(n);
			continue;
		}
		if (n.matches(SKIP)) continue;
		if (!n.matches(BLOCK) && !n.querySelector(BLOCK)) {
			run += inline(n);
			continue;
		}
		end();
		const heading = /^H([1-6])$/.exec(n.tagName);
		if (heading) {
			const text = headingText(n);
			if (text) out.push(`${'#'.repeat(Number(heading[1]))} ${text}`);
		} else if (n.tagName === 'PRE') out.push(code(n));
		else if (n.tagName === 'TABLE') out.push(table(n as HTMLTableElement));
		else if (n.tagName === 'UL' || n.tagName === 'OL') out.push(list(n, 0));
		else if (n.tagName === 'HR') out.push('---');
		else if (n.tagName === 'BLOCKQUOTE')
			out.push(
				blocks(n)
					.join('\n')
					.split('\n')
					.map((l) => `> ${l}`)
					.join('\n')
			);
		else if (n.tagName === 'DT' || n.tagName === 'SUMMARY') {
			const text = line(n);
			if (text) out.push(/[*`]/.test(text) ? text : `**${text}**`);
		} else out.push(...blocks(n));
	}
	end();
	return out.filter((b) => b.trim());
}

/** Null when the page says no more than its plain text does. */
export function markdownFromHtml(html: string, plain = ''): string | null {
	// what was copied in a writing box here is already understood
	if (!html || html.includes('data-pm-slice')) return null;
	const { body } = new DOMParser().parseFromString(html, 'text/html');
	const has = (what: string) => body.querySelectorAll(what).length;
	if (!has('h1,h2,h3,h4,h5,h6,pre,table,ul,ol,blockquote,img') && has('p') < 2) return null;
	// a file shown as it is: its text is what was meant
	if (has('pre') === 1 && body.querySelector('pre')!.textContent.trim() === plain.trim())
		return null;
	keepInside(body);
	return blocks(body).join('\n\n') || null;
}

const ASIDE =
	'nav,footer,form,dialog,[role=navigation],[role=search],[role=dialog],[aria-hidden=true],.mw-editsection,sup.reference,.reflist,.shortdescription,.noprint,.navbox,.sidebar,.article-footer';

/** What a page of another site says, without what's around it. Null when that isn't clear. */
export function articleFrom(html: string, url: string): string | null {
	const page = new DOMParser().parseFromString(html, 'text/html');
	const size = (el: Element) => el.textContent.trim().length;
	const biggest = (what: string) =>
		[...page.querySelectorAll(what)].sort((a, b) => size(b) - size(a)).at(0);
	const main = biggest('main, [role=main], #main, #content') ?? page.body;
	const article = biggest('article, .mw-parser-output');
	// a README is what a page of code is about, however much there is around it
	const readme = biggest('.markdown-body');
	const root =
		readme && size(readme) > 800
			? readme
			: article && size(article) > size(main) * 0.4
				? article
				: main;
	const title = (root.querySelector('h1') ?? page.querySelector('h1'))?.textContent.trim();
	for (const el of root.querySelectorAll(ASIDE)) el.remove();
	// a box beside the text that is mostly links leads elsewhere; one with words is a remark
	for (const el of root.querySelectorAll('aside')) {
		const links = [...el.querySelectorAll('a')].reduce((n, a) => n + size(a), 0);
		if (links > size(el) / 2) el.remove();
	}
	const here = withoutHash(url);
	const find = headingsOf(root);
	for (const [what, at] of [
		['a[href]', 'href'],
		['img[src]', 'src']
	] as const)
		for (const el of root.querySelectorAll(what)) {
			const raw = el.getAttribute(at)!;
			const full = URL.canParse(raw, url) ? new URL(raw, url).href : '';
			if (at === 'href' && full && withoutHash(full) === here) leadTo(el, find(new URL(full).hash));
			else if (!full) el.removeAttribute(at);
			else el.setAttribute(at, full);
		}
	const parts = blocks(root);
	// the title is where it begins: notices and ways back come before it
	const first = root.querySelector('h1') ? parts.findIndex((b) => b.startsWith('# ')) : -1;
	const text = parts.slice(first > 0 && first < 12 ? first : 0).join('\n\n');
	const inLinks = [...root.querySelectorAll('a')].reduce((n, a) => n + size(a), 0);
	if (root === page.body && inLinks > size(root) / 2) return null;
	// a page that is only put together by its scripts says next to nothing yet
	if (text.length < 300) return null;
	return title && !text.startsWith('# ') ? `# ${title.replace(/\s+/g, ' ')}\n\n${text}` : text;
}
