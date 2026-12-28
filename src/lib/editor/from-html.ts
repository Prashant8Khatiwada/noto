// What's copied from a web page, as Markdown: headings, lists, tables, links and code stay
// what they were. Read with DOMParser, which runs no scripts and loads nothing.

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
			const label = text.trim().replace(/[[\]\n]/g, '');
			// an address with a space or a loose bracket in it wouldn't be read back
			if (!label || !/^https?:\/\/[^\s<>"]+$/i.test(href)) return text;
			const safe = href.replace(/\(/g, '%28').replace(/\)/g, '%29');
			return text.replace(text.trim(), () => `[${label}](${safe})`);
		}
		case 'IMG': {
			const alt = squeeze(n.getAttribute('alt') ?? '')
				.replace(/[[\]]/g, '')
				.trim();
			const src = n.getAttribute('src') ?? '';
			return alt && /^https?:\/\/[^\s()<>"]+$/i.test(src) ? `![${alt}](${src})` : '';
		}
		default:
			return inner();
	}
}
const line = (n: Node) => inline(n).replace(/\s+/g, ' ').trim();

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
	const rows = [...t.rows].map((r) =>
		[...r.cells].map((c) => line(c).replace(/(?<!\\)\|/g, '\\|') || ' ')
	);
	const wide = Math.max(0, ...rows.map((r) => r.length));
	if (wide < 2) return rows.map((r) => r.join(' ')).join('\n\n');
	const row = (r: string[]) =>
		`| ${Array.from({ length: wide }, (_, i) => r[i] ?? ' ').join(' | ')} |`;
	return [row(rows[0]), row(Array<string>(wide).fill('---')), ...rows.slice(1).map(row)].join('\n');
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
			const text = line(n)
				.replace(/\s*[¶#]$/, '')
				.replace(/^\*\*(.*)\*\*$/, '$1');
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
	if (!has('h1,h2,h3,h4,h5,h6,pre,table,ul,ol,blockquote') && has('p') < 2) return null;
	// a file shown as it is: its text is what was meant
	if (has('pre') === 1 && body.querySelector('pre')!.textContent.trim() === plain.trim())
		return null;
	return blocks(body).join('\n\n') || null;
}
