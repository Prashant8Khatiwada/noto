// Reads JSON the way chat apps really give it: curly or single quotes, commas too many or
// too few, line breaks and quotes inside a text, comments, words without quotes, an end
// that's missing. Anything JSON.parse can read is left to it.

export type Loose = {
	value: unknown;
	/** it wasn't valid JSON: something had to be guessed */
	repaired: boolean;
	/** it stops in the middle: the last thing may be incomplete */
	cutOff: boolean;
};

const PAIRS: Record<string, string> = {
	'"': '"',
	'“': '”',
	'„': '“',
	"'": "'",
	'‘': '’',
	'«': '»'
};
const ESCAPES: Record<string, string> = { n: '\n', t: '\t', r: '', b: '', f: '' };
const WORDS: Record<string, unknown> = {
	true: true,
	false: false,
	null: null,
	None: null,
	True: true,
	False: false,
	undefined: null
};
const MAX_DEPTH = 40;

/** The first value that starts with { or [ in the text; null if there is none. */
export function looseJson(text: string): Loose | null {
	const src = text
		.replace(/[\u200b-\u200d\u2060\ufeff]/g, '')
		.replace(/[\u00a0\u2028\u2029]/g, ' ');
	const start = src.search(/[{[]/);
	if (start < 0) return null;
	const end = Math.max(src.lastIndexOf('}'), src.lastIndexOf(']'));
	if (end > start)
		try {
			return { value: JSON.parse(src.slice(start, end + 1)), repaired: false, cutOff: false };
		} catch {
			// read it by hand
		}
	const reader = new Reader(src, start);
	const value = reader.value(0);
	return { value, repaired: true, cutOff: reader.cutOff };
}

class Reader {
	cutOff = false;
	constructor(
		private s: string,
		private i: number
	) {}

	/** Over spaces and comments. */
	private skip() {
		for (;;) {
			while (/\s/.test(this.s[this.i] ?? '')) this.i++;
			const two = this.s.slice(this.i, this.i + 2);
			if (two === '//') {
				const nl = this.s.indexOf('\n', this.i);
				this.i = nl < 0 ? this.s.length : nl;
			} else if (two === '/*') {
				const close = this.s.indexOf('*/', this.i);
				this.i = close < 0 ? this.s.length : close + 2;
			} else return;
		}
	}
	/** What comes next, over spaces; '' at the end, which is then too early. */
	private peek() {
		this.skip();
		const c = this.s[this.i] ?? '';
		if (!c) this.cutOff = true;
		return c;
	}

	value(depth: number): unknown {
		const c = this.peek();
		if (depth > MAX_DEPTH) {
			this.i = this.s.length;
			return null;
		}
		if (c === '{') return this.object(depth);
		if (c === '[') return this.array(depth);
		if (c in PAIRS) return this.string();
		return this.word();
	}

	private object(depth: number) {
		const out: Record<string, unknown> = {};
		this.i++;
		for (;;) {
			const c = this.peek();
			if (!c) return out;
			if (c === '}') {
				this.i++;
				return out;
			}
			// a list closed by the one around it: this object was left open
			if (c === ']') return out;
			if (c === ',' || c === ';') {
				this.i++;
				continue;
			}
			const from = this.i;
			const key = c in PAIRS ? this.string() : this.name();
			if (this.peek() === ':' || this.s[this.i] === '=') {
				this.i++;
				const value = this.value(depth + 1);
				// "__proto__" and the like are only names
				Object.defineProperty(out, key, {
					value,
					enumerable: true,
					configurable: true,
					writable: true
				});
			} else if (this.i === from) this.i++; // nothing readable: go on after it
		}
	}

	private array(depth: number) {
		const out: unknown[] = [];
		this.i++;
		for (;;) {
			const c = this.peek();
			if (!c) return out;
			if (c === ']') {
				this.i++;
				return out;
			}
			if (c === '}') {
				// closed with the wrong bracket, or not at all
				const next = /^\}\s*[\]}]/.test(this.s.slice(this.i, this.i + 40));
				if (!next) return out;
				this.i++;
				continue;
			}
			if (c === ',' || c === ';') {
				this.i++;
				continue;
			}
			const from = this.i;
			out.push(this.value(depth + 1));
			if (this.i === from) this.i++;
		}
	}

	private string() {
		const open = this.s[this.i++];
		const close = PAIRS[open];
		let out = '';
		for (; this.i < this.s.length; this.i++) {
			const c = this.s[this.i];
			if (c === '\\') {
				const n = this.s[++this.i] ?? '';
				const hex = n === 'u' && /^[0-9a-f]{4}/i.exec(this.s.slice(this.i + 1, this.i + 5))?.[0];
				if (hex) {
					out += String.fromCharCode(parseInt(hex, 16));
					this.i += 4;
				} else out += ESCAPES[n] ?? n;
			} else if ((c === close || (open === '“' && c === '"')) && this.ends()) {
				this.i++;
				return out;
			} else out += c;
		}
		this.cutOff = true;
		return out;
	}

	/** A quote inside a text is only its end if what follows can follow a text. */
	private ends() {
		const rest = this.s.slice(this.i + 1, this.i + 200);
		const m = /^\s*(.?)/s.exec(rest)!;
		if (!m[1] || '}]:'.includes(m[1])) return true;
		const after = rest.slice(m[0].length).trimStart();
		// "…", then the next text, name, number or bracket
		if (m[1] === ',')
			return !after || /^(["“„'‘«{[\]}/]|-?\d|[\w$]+\s*:|(true|false|null)\b)/.test(after);
		// a comma left out between two lines
		return /^\s*\n\s*["“{[/]/.test(rest);
	}

	private name() {
		const m = /^[^\s:=,{}[\]"]+/.exec(this.s.slice(this.i, this.i + 200))?.[0] ?? '';
		this.i += m.length;
		return m;
	}

	/** A number, true, null, or text somebody left the quotes off. */
	private word() {
		const line = /^[^,}\]\n]*/.exec(this.s.slice(this.i))![0];
		this.i += line.length;
		const w = line.trim();
		if (Object.hasOwn(WORDS, w)) return WORDS[w];
		return w && !Number.isNaN(Number(w)) ? Number(w) : w;
	}
}
