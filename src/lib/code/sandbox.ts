// Where code from a note runs: a worker in a hidden frame that has an origin of its own. It
// can't see the app, the account, cookies or storage, and can't reach any address but the
// one its language is loaded from. Whoever wrote the code, a reader can press Run.

import type { Runs } from './languages.js';

const PYODIDE = 'https://cdn.jsdelivr.net/pyodide/v314.0.8/full/';
const TYPESCRIPT = 'https://cdn.jsdelivr.net/npm/typescript@5.9.3/lib/typescript.min.js';
const LIB: Record<Runs, string> = { js: '', ts: TYPESCRIPT, py: PYODIDE };

export const RUN_LIMIT = 10_000;
const LOAD_LIMIT = 90_000; // Python on a slow line
export const MAX_LINES = 500;

export type Line = { k: 'out' | 'err' | 'value' | 'info' | 'typed'; v: string };
const KINDS = new Set(['out', 'err', 'value', 'info']);

/** The frame's page. Exported so a test can read its rules. */
export function framePage(runs: Runs, worker: string): string {
	const lib = LIB[runs];
	const rules = [
		"default-src 'none'",
		`script-src 'unsafe-inline' 'unsafe-eval' blob: ${lib}`.trim(),
		`connect-src ${runs === 'py' ? lib : "'none'"}`,
		`worker-src blob:${runs === 'py' ? ' data:' : ''}`
	].join('; ');
	// "<" is written so that nothing in it can end the script
	const source = JSON.stringify(worker).replaceAll('<', '\\u003c');
	return `<!doctype html><meta http-equiv="Content-Security-Policy" content="${rules}"><script>
const source = ${source}, py = ${runs === 'py'};
let w, sent, heard, n = 0;
// Python needs a module worker. Chrome only makes one here from a data: address; should a
// browser want it the other way round, that's tried next
const ways = [
	...(py ? [() => 'data:text/javascript,' + encodeURIComponent(source)] : []),
	() => URL.createObjectURL(new Blob([source], { type: 'text/javascript' }))
];
const start = () => {
	w = new Worker(ways.shift()(), py ? { type: 'module' } : {});
	w.onmessage = (e) => {
		heard = true;
		// far more than the worker sends by itself: somebody is flooding
		if (++n > 2000) { w.terminate(); parent.postMessage({ t: 'flood' }, '*'); }
		else parent.postMessage(e.data, '*');
	};
	w.onerror = (e) => {
		e.preventDefault();
		if (heard) return;
		if (!ways.length) return parent.postMessage({ t: 'broken' }, '*');
		start();
		if (sent) w.postMessage(sent);
	};
};
start();
onmessage = (e) => { if (e.source === parent) { n = 0; sent = e.data; w.postMessage(sent); } };
parent.postMessage({ t: 'up' }, '*');
</script>`;
}

export type Sandbox = {
	/** Resolves when it's done, was stopped, or took too long. */
	run(code: string): Promise<void>;
	/** One more line, against what the code left behind. */
	line(code: string): Promise<void>;
	/** Ends it, whatever it's doing. */
	close(): void;
};

export async function openSandbox(runs: Runs, say: (line: Line) => void): Promise<Sandbox> {
	const { default: worker } =
		runs === 'py' ? await import('./py-worker.js?raw') : await import('./js-worker.js?raw');
	const frame = document.createElement('iframe');
	frame.setAttribute('sandbox', 'allow-scripts');
	frame.setAttribute('aria-hidden', 'true');
	frame.tabIndex = -1;
	frame.title = 'Runs the code';
	frame.style.display = 'none';
	frame.srcdoc = framePage(runs, worker);

	let settle: (() => void) | null = null;
	let timer: ReturnType<typeof setTimeout> | undefined;
	let lines = 0;
	let isUp: () => void;
	const up = new Promise<void>((r) => (isUp = r));

	const finish = () => {
		clearTimeout(timer);
		settle?.();
		settle = null;
	};
	const close = () => {
		removeEventListener('message', hear);
		frame.remove();
		isUp();
		finish();
	};
	const limit = (ms: number, why: string) => {
		clearTimeout(timer);
		timer = setTimeout(() => {
			say({ k: 'err', v: why });
			close();
		}, ms);
	};
	function hear(e: MessageEvent) {
		if (e.source !== frame.contentWindow) return;
		// written by the code in there: believe nothing about it
		const m = e.data as { t?: unknown; k?: unknown; v?: unknown } | null;
		if (m?.t === 'up') isUp();
		else if (m?.t === 'ready' && settle)
			limit(
				RUN_LIMIT,
				`Stopped after ${RUN_LIMIT / 1000} seconds. Is there a loop that never ends?`
			);
		else if (m?.t === 'done') finish();
		else if (m?.t === 'broken' || m?.t === 'flood') {
			say({
				k: 'err',
				v: m.t === 'flood' ? 'Stopped: too much at once.' : 'This browser could not start it.'
			});
			close();
		} else if (m?.t === 'out' && KINDS.has(m.k as string) && typeof m.v === 'string') {
			// the worker stops by itself at MAX_LINES; this is for code that gets round it
			if (++lines < MAX_LINES * 2) say({ k: m.k as Line['k'], v: m.v.slice(0, 20_000) });
		}
	}
	addEventListener('message', hear);
	document.body.append(frame);

	const send = async (t: 'run' | 'line', code: string) => {
		lines = 0;
		await up;
		if (!frame.isConnected) return;
		await new Promise<void>((r) => {
			settle = r;
			limit(LOAD_LIMIT, 'It could not be loaded. Check your connection and try again.');
			frame.contentWindow!.postMessage({ t, code, lib: LIB[runs], max: MAX_LINES }, '*');
		});
	};
	return { run: (code) => send('run', code), line: (code) => send('line', code), close };
}
