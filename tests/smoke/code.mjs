// Code blocks and pasted Markdown in a real browser: running it, the terminal, and that code
// in a note can reach nothing. Python and TypeScript are loaded from their CDN.
//   node tests/smoke/code.mjs [screenshot-dir]
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { mkdirSync } from 'node:fs';

const B = process.env.BASE ?? 'http://localhost:5173';
const out = process.argv[2] ?? 'test-results/smoke';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 1000 } });
await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: B });
// no tour in the way
await ctx.addInitScript("try{localStorage.setItem('sketchroad:toured','1')}catch{}");
const page = await ctx.newPage();
page.setDefaultTimeout(10_000);
let failed = 0;
const check = (name, cond, got = '') => {
	console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}${cond ? '' : `  got: ${got}`}`);
	if (!cond) failed++;
};
page.on('pageerror', (e) => check(`no page error: ${e.message}`, false));
// an address that would answer anyone: nothing may arrive here
let hits = 0;
const other = createServer((_q, r) => {
	hits++;
	r.setHeader('access-control-allow-origin', '*');
	r.setHeader('content-type', 'text/javascript');
	r.end('1');
});
await new Promise((r) => other.listen(0, r));
const O = `http://localhost:${other.address().port}`;

await page.goto(`${B}/register`);
await page.fill('input[name=name]', 'Code Demo');
await page.fill('input[name=email]', `code-ui-${Date.now()}@example.com`);
await page.fill('input[name=password]', 'password123');
await page.click('button:has-text("Create account")');
await page.waitForURL('**/today');
await page.waitForLoadState('networkidle');

const editor = page.locator('main .ProseMirror').first();
/**
 * Pastes as another program would hand it over.
 * @param {string} text
 * @param {Record<string, string>} more
 */
const paste = (text, more = {}) =>
	editor.evaluate(
		(el, [t, m]) => {
			el.focus();
			const data = new DataTransfer();
			data.setData('text/plain', t);
			for (const [k, v] of Object.entries(m)) data.setData(k, v);
			el.dispatchEvent(
				new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })
			);
		},
		[text, more]
	);
const save = async () => {
	const before = await page.locator('main [data-code]').count();
	await editor.press('ControlOrMeta+Enter');
	await page.waitForFunction(
		(n) => document.querySelectorAll('main [data-code]').length > n,
		before
	);
	await page.waitForFunction(
		() => !document.querySelector('main .ProseMirror')?.textContent?.trim()
	);
};
/** @param {string} has */
const block = (has) => page.locator('main [data-code]').filter({ hasText: has }).first();
/**
 * Runs a block and waits until it's done.
 * @param {import('playwright').Locator} b
 */
const run = async (b, ms = 20_000) => {
	await b.getByRole('button', { name: /^Run/ }).click();
	await b.getByRole('button', { name: 'Run again' }).waitFor({ timeout: ms });
	return b.getByRole('log').innerText();
};
/**
 * @param {import('playwright').Locator} b
 * @param {string} line
 */
const type = async (b, line) => {
	await b.getByLabel('A line to run').fill(line);
	await b.getByLabel('A line to run').press('Enter');
	await page.waitForTimeout(150);
	await b.getByRole('button', { name: 'Run again' }).waitFor({ timeout: 20_000 });
	await page.waitForTimeout(150);
	return b.getByRole('log').innerText();
};

// ---- Markdown pasted in
const js = `var twoSum = function(nums, target) {
  const seen = new Map();
  for (let i = 0; i < nums.length; i++) {
    if (seen.has(target - nums[i])) return [seen.get(target - nums[i]), i];
    seen.set(nums[i], i);
  }
};
console.log('ready', { a: [1, 'x'] });`;
await paste(
	`# Two Sum\n\nLook for the **other half** in a map.\n\n| Way | Time |\n|---|---:|\n| Map | O(n) |\n\n\`\`\`js\n${js}\n\`\`\`\n\n- [x] solved\n- ~~brute force~~`
);
check(
	'Markdown shows formatted while writing',
	(await editor.locator('h1, strong, pre, s').count()) === 4
);
await save();
const two = block('twoSum');
check('it is one note with a table', (await page.locator('main table').count()) === 1);
check(
	'its checklist stays, ticked',
	await page.locator('main li [role=checkbox]').first().isChecked()
);
check('struck text', (await page.locator('main s').first().innerText()) === 'brute force');

// ---- JavaScript
let log = await run(two);
check('prints what the code prints', log.trim() === 'ready { a: [1, "x"] }', log);
log = await type(two, 'twoSum([2, 7, 11], 9)');
check('a line can use the code', log.includes('[0, 1]'), log);
await type(two, 'const x = 5');
log = await type(two, 'x * 2');
check('a line can use the line before', log.trimEnd().endsWith('10'), log);
log = await type(two, 'nope()');
check('mistakes are shown', log.includes('ReferenceError: nope is not defined'), log);
check('running it did not open the note', (await page.getByRole('dialog').count()) === 0);
await page.screenshot({ path: `${out}/code-js.png` });

// ---- a loop that never ends, and one that floods
await paste('```js\nwhile (true) {}\n```');
await save();
const loop = block('while (true) {}');
await loop.getByRole('button', { name: 'Run', exact: true }).click();
await loop.getByRole('button', { name: 'Stop' }).click();
check('Stop stops it', (await loop.getByRole('log').innerText()).includes('Stopped.'));
const slow = loop
	.getByRole('button', { name: /^Run/ })
	.click()
	.then(() => loop.getByText('Stopped after 10 seconds').waitFor({ timeout: 30_000 }))
	.then(
		() => true,
		() => false
	);

// ---- what it can't do
await paste(`\`\`\`js
const tries = {
  fetch: () => fetch('${O}/a'),
  app: () => fetch('${B}/api/v1/me', { credentials: 'include' }),
  script: () => importScripts('${O}/b.js'),
  socket: () => new Promise((ok, no) => { const s = new WebSocket('${O.replace('http', 'ws')}/c'); s.onopen = ok; s.onerror = () => no('blocked'); }),
  nested: () => new Promise((ok, no) => { const w = new Worker(URL.createObjectURL(new Blob(["fetch('${O}/d').then(() => postMessage(1), () => postMessage(0))"]))); w.onmessage = (e) => e.data ? ok() : no('blocked'); w.onerror = () => no('blocked'); }),
  storage: () => new Promise((ok, no) => { const r = indexedDB.open('x'); r.onsuccess = ok; r.onerror = () => no('blocked'); }),
  page: () => { if (typeof document === 'undefined' && typeof parent === 'undefined') throw 'blocked'; },
  cookies: () => { if (typeof cookieStore === 'undefined') throw 'blocked'; return cookieStore.getAll().then((c) => { if (!c.length) throw 'blocked'; }); }
};
self.probe = async () => { const got = []; for (const [k, f] of Object.entries(tries)) { try { await f(); got.push(k); } catch {} } return 'got: ' + got.join(','); };
postMessage({ t: 'out', k: '<img src=x onerror=alert(1)>', v: 'forged kind' });
postMessage({ t: 'out', k: 'out', v: '<img src=x onerror=alert(1)>' });
\`\`\``);
await save();
const probe = block('const tries');
log = await run(probe);
check('what it says is only text', log.includes('<img src=x') && !log.includes('forged'), log);
log = await type(probe, 'probe()');
check('it reaches no address, storage, cookie or page', log.trimEnd().endsWith('"got: "'), log);
check('nothing left the browser', hits === 0);
log = await type(probe, 'for (let i = 0; i < 1e5; i++) console.log(i)');
check('a flood of lines is cut', log.includes('More was printed'), log.slice(-200));
check('a loop that never ends is stopped after 10 seconds', await slow);
await loop.getByRole('button', { name: 'Close the terminal' }).click();
check('closed means gone', (await loop.getByRole('log').count()) === 0);

// ---- TypeScript, Python (copied from an editor), a terminal
await paste('```ts\nexport const add = (a: number, b: number): number => a + b;\n```');
await save();
const ts = block('a: number');
await run(ts, 60_000);
log = await type(ts, 'add(2, 3) as number');
check('TypeScript runs', log.trimEnd().endsWith('5'), log);

const py = `class Solution:
    def twoSum(self, nums: List[int], target: int) -> List[int]:
        seen = {}
        for i, n in enumerate(nums):
            if target - n in seen:
                return [seen[target - n], i]
            seen[n] = i

# not a heading
print(Solution().twoSum([3, 2, 4], 6))
print(ListNode(1, ListNode(2)))
print(1 / 0)`;
await paste(py, { 'vscode-editor-data': '{"version":1,"mode":"python"}' });
await save();
const python = block('class Solution');
log = await run(python, 90_000);
check('Python runs, with what LeetCode has ready', log.includes('[1, 2]\n1 -> 2'), log);
check(
	'Python mistakes name the line',
	log.includes('ZeroDivisionError') && log.includes('(line 12)'),
	log
);
log = await type(python, 'Solution().twoSum([2, 7], 9)');
check('a Python line answers', log.trimEnd().endsWith('[0, 1]'), log);
await type(python, `import js; js.fetch("${O}/py").catch(lambda e: print("blocked"))`);
await page.waitForTimeout(500);
log = await python.getByRole('log').innerText();
check('Python is told no', log.includes('\nblocked'), log.slice(-300));
check('Python reaches nothing either', hits === 0);

await paste('```bash\n$ npm test\n3 passed\n```');
await save();
const sh = block('npm test');
check('a shell block has no Run', (await sh.getByRole('button', { name: 'Run' }).count()) === 0);
await sh.getByRole('button', { name: 'Copy' }).click();
check(
	'Copy takes only the command',
	(await page.evaluate(() => navigator.clipboard.readText())) === 'npm test'
);
await paste('```cpp\nint main() { return 0; }\n```');
await save();
check(
	'C++ has no Run',
	(await block('int main').getByRole('button', { name: 'Run' }).count()) === 0
);
await page.screenshot({ path: `${out}/code-all.png`, fullPage: true });
await page.evaluate(() => document.documentElement.classList.add('dark'));
await page.setViewportSize({ width: 390, height: 900 });
await two.scrollIntoViewIfNeeded();
await page.screenshot({ path: `${out}/code-phone.png` });
check(
	'nothing is wider than a phone',
	await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
);

// the other address does answer, when asked from outside the sandbox
await page.request.get(O);
check('the address that was tried works', hits === 1, hits);
other.close();
await browser.close();
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
