// What a code block's language word means here.

export type Runs = 'js' | 'ts' | 'py';
const RUNS = new Map<string, Runs>(
	Object.entries({
		js: 'js',
		javascript: 'js',
		node: 'js',
		mjs: 'js',
		ts: 'ts',
		typescript: 'ts',
		py: 'py',
		python: 'py',
		python3: 'py'
	})
);
/** Can it run in the browser? Others (C++, Java, Go…) would need a server to run on. */
export const runsAs = (lang: string): Runs | null => RUNS.get(lang.toLowerCase()) ?? null;

export const isShell = (lang: string) =>
	/^(bash|sh|shell|zsh|console|terminal|shellsession|powershell|cmd)$/i.test(lang);

export type ShellLine = { command: boolean; text: string };
/** "$ npm test" is a command, the lines between are what it said. Without a $ it's a script. */
export function shellLines(code: string): ShellLine[] {
	const lines = code.split('\n');
	const session = lines.some((l) => /^[$%❯] /.test(l));
	let goesOn = false; // a command that ended in \
	return lines.map((l) => {
		const m = /^[$%❯] (.*)$/.exec(l);
		const command = !session || !!m || goesOn;
		goesOn = command && l.endsWith('\\');
		return { command, text: m ? m[1] : l };
	});
}
/** What Copy takes from it: only what one would type. */
export const shellToCopy = (code: string) =>
	shellLines(code)
		.filter((l) => l.command)
		.map((l) => l.text)
		.join('\n');

/** A line to try, from the last function in the code: "twoSum(…)", "Solution().twoSum(…)". */
export function callToTry(code: string, runs: Runs): string {
	if (runs === 'py') {
		let cls = '';
		let call = '';
		for (const line of code.split('\n')) {
			const c = /^class (\w+)/.exec(line);
			if (c) cls = c[1];
			const f = /^(\s*)def (\w+)/.exec(line);
			if (!f || f[2].startsWith('_')) continue;
			if (!f[1]) call = `${f[2]}(…)`;
			else if (cls && f[1].length <= 4) call = `${cls}().${f[2]}(…)`;
		}
		return call;
	}
	const names = [
		...code.matchAll(
			/^(?:export\s+(?:default\s+)?)?(?:(?:async\s+)?function\*?\s+(\w+)|(?:var|let|const)\s+(\w+)\s*(?::[^=\n]+)?=\s*(?:async\s*)?(?:function|\([^\n]*=>|\w+\s*=>))/gm
		)
	];
	const last = names.at(-1);
	return last ? `${last[1] ?? last[2]}(…)` : '';
}
