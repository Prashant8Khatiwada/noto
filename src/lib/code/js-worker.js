/* eslint-disable */
// @ts-nocheck
// Runs JavaScript (and TypeScript, once its types are taken out) inside the sandbox. Sent
// there as text, see sandbox.ts: nothing from the app can be used here.
const post = self.postMessage.bind(self);
const say = (k, v) => post({ t: 'out', k, v: String(v).slice(0, 20000) });
// what the code prints, up to a point; mistakes and answers always show
let printed = 0;
let max = 500;
const print = (k, v) => {
	if (++printed <= max) say(k, v);
	else if (printed === max + 1) say('info', 'More was printed. It’s left out here.');
};

function show(v, depth = 0, seen = []) {
	if (typeof v === 'string') return depth ? JSON.stringify(v) : v;
	if (typeof v === 'bigint') return v + 'n';
	if (typeof v === 'function')
		return `[${/^class\b/.test(String(v)) ? 'class' : 'function'} ${v.name || '(no name)'}]`;
	if (v === null || typeof v !== 'object') return Object.is(v, -0) ? '-0' : String(v);
	if (v instanceof Error) return `${v.name}: ${v.message}`;
	if (v instanceof Date || v instanceof RegExp) return String(v);
	if (seen.includes(v)) return '[circular]';
	if (depth > 8) return '…';
	const at = [...seen, v];
	const list = (items, open, close) => {
		const all = [...items];
		const some = all.slice(0, 200);
		if (all.length > 200) some.push(`… ${all.length - 200} more`);
		return some.length ? `${open}${some.join(', ')}${close}` : (open + close).replace(/\s/g, '');
	};
	const one = (x) => show(x, depth + 1, at);
	if (Array.isArray(v) || ArrayBuffer.isView(v)) return list(Array.from(v, one), '[', ']');
	if (v instanceof Map)
		return `Map(${v.size}) ${list(
			Array.from(v, ([k, x]) => `${one(k)} => ${one(x)}`),
			'{ ',
			' }'
		)}`;
	if (v instanceof Set) return `Set(${v.size}) ${list(Array.from(v, one), '{ ', ' }')}`;
	if (v instanceof Promise) return 'Promise';
	const name = v.constructor && v.constructor !== Object ? `${v.constructor.name} ` : '';
	return (
		name +
		list(
			Object.keys(v).map((k) => `${k}: ${one(v[k])}`),
			'{ ',
			' }'
		)
	);
}

for (const k of ['log', 'info', 'debug', 'warn', 'error'])
	console[k] = (...a) =>
		print(k === 'warn' || k === 'error' ? 'err' : 'out', a.map((x) => show(x)).join(' '));
console.table = console.dir = (x) => console.log(x);
console.assert = (ok, ...a) => ok || console.error('Assertion failed:', ...a);

// what LeetCode has ready for its list and tree problems
self.ListNode = function ListNode(val, next) {
	this.val = val === undefined ? 0 : val;
	this.next = next === undefined ? null : next;
};
self.TreeNode = function TreeNode(val, left, right) {
	this.val = val === undefined ? 0 : val;
	this.left = left === undefined ? null : left;
	this.right = right === undefined ? null : right;
};

function fail(e, lines) {
	const at = lines && /blob:[^\s)]*:(\d+):\d+/.exec((e && e.stack) || '');
	say(
		'err',
		(e instanceof Error ? `${e.name}: ${e.message}` : `Thrown: ${show(e)}`) +
			(at ? ` (line ${at[1]})` : '')
	);
}
self.addEventListener('unhandledrejection', (e) => (e.preventDefault(), fail(e.reason, true)));
self.addEventListener('error', (e) => (e.preventDefault(), fail(e.error || e.message, true)));

function plain(code, typed) {
	const js = typed
		? ts.transpile(code, { target: 'ES2022', module: 'ESNext', removeComments: false })
		: code;
	// one file is all there is: exports mean nothing
	return js
		.replace(/^export\s+\{[^}]*\};?\s*$/gm, '')
		.replace(/^export\s+(?:default\s+)?(?=\S)/gm, '');
}

self.onmessage = async ({ data }) => {
	printed = 0;
	max = data.max;
	try {
		if (data.lib && !self.ts) {
			say('info', 'Getting TypeScript…');
			importScripts(data.lib);
		}
		post({ t: 'ready' });
		if (data.t === 'run') {
			// as a script of its own, so what it declares is there for the lines typed after it
			const url = URL.createObjectURL(
				new Blob([plain(data.code, !!data.lib)], { type: 'text/javascript' })
			);
			try {
				importScripts(url);
			} finally {
				URL.revokeObjectURL(url);
			}
		} else {
			const line = plain(data.code, !!data.lib)
				.trim()
				.replace(/;$/, '')
				.replace(/^(?:let|const)\s/, 'var ');
			let value;
			try {
				value = (0, eval)(`(${line}\n)`);
			} catch (e) {
				if (!(e instanceof SyntaxError)) throw e;
				value = (0, eval)(line);
			}
			value = await value;
			if (value !== undefined) say('value', show(value, typeof value === 'string' ? 1 : 0));
		}
	} catch (e) {
		fail(e, data.t === 'run' && !data.lib);
	}
	post({ t: 'done' });
};
