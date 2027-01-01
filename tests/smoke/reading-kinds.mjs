// Code and tables take longer than sentences: the same minutes everywhere, and the line goes by them.
//   pnpm exec node tests/smoke/reading-kinds.mjs [screenshot-dir]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const B = process.env.BASE ?? 'http://localhost:5173';
const out = process.argv[2] ?? 'test-results/reading-kinds';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
/** @type {string[]} */
const results = [];
/** @param {string} name @param {boolean} cond */
const check = (name, cond) => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
const headers = { origin: B, 'x-sveltekit-action': 'true' };
/** @param {string} who */
async function signUp(who) {
	const page = await (
		await browser.newContext({ viewport: { width: 1360, height: 900 }, colorScheme: 'dark' })
	).newPage();
	page.setDefaultTimeout(12_000);
	page.on('pageerror', (e) => results.push(`FAIL  page error: ${e.message}`));
	await page.goto(`${B}/register`);
	await page.fill('input[name=name]', 'Reader');
	await page.fill('input[name=email]', `kinds-${who}-${Date.now()}@example.com`);
	await page.fill('input[name=password]', 'password123');
	await page.click('button:has-text("Create account")');
	await page.waitForURL('**/today');
	await page.locator('[data-guided-tour]').waitFor();
	await page.keyboard.press('Escape');
	return page;
}
const prose = 'Lists keep things in order, and you can change them whenever you like. ';
// 975 words, then 900 of code (1800), then 975 again
const some = Array.from({ length: 15 }, () => prose.repeat(5)).join('\n\n');
const code = 'put the thing away again now\n'.repeat(150);
const text = `# All about lists\n\n${some}\n\n\`\`\`\n${code}\`\`\`\n\n${some}`;
const page = await signUp('me');
try {
	await page.request.post(`${B}/items?/capture`, { headers, form: { text, whole: '1' } });
	await page.goto(`${B}/today`);
	await page.waitForLoadState('networkidle');
	const button = page.getByRole('button', { name: /Read all of it/ }).first();
	const min = (/** @type {string} */ s) => Number(s.match(/(\d+) min/)?.[1]);
	const told = min(await button.innerText());
	check(`code counts twice (${told} min, 13 by words alone)`, told === 17);
	await button.click();
	const reader = page.locator('[data-reader]');
	await reader.locator('[data-begin]').waitFor();
	const inside = min(await reader.locator('[data-begin]').innerText());
	check(`the reader says the same (${inside} min)`, inside === told);
	/** how far the line is, with the top of the code so far up the page */
	const line = async (/** @type {number} */ part) => {
		await reader.locator('[data-reading]').evaluate((e, part) => {
			const block = [...(e.querySelector('.doc')?.children ?? [])].find((c) =>
				c.querySelector('pre')
			);
			const b = /** @type {Element} */ (block).getBoundingClientRect();
			e.scrollTop += b.top + b.height * part - e.getBoundingClientRect().top;
		}, part);
		await page.waitForTimeout(200);
		return reader
			.locator('[data-far]')
			.evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a);
	};
	const from = await line(0);
	const to = await line(1);
	// 1800 of 3750 words; the screen ahead counts a little
	check(
		`the line goes by what was read (${from.toFixed(2)} to ${to.toFixed(2)})`,
		Math.abs(from - 0.28) < 0.06 && Math.abs(to - 0.78) < 0.06
	);
	await reader.locator('[data-reading]').evaluate((e) => e.scrollTo(0, e.scrollHeight));
	await page.waitForTimeout(200);
	const end = await reader
		.locator('[data-far]')
		.evaluate((e) => new DOMMatrix(getComputedStyle(e).transform).a);
	check(`and is full at the end (${end.toFixed(3)})`, end > 0.99);
	await page.screenshot({ path: `${out}/end.png` });
	await reader.getByRole('button', { name: 'Close' }).click();
	await page.getByRole('button', { name: 'Sticky notes' }).click();
	await page.getByRole('tab', { name: /Reading/ }).click();
	const row = page.getByRole('listitem').filter({ hasText: 'All about lists' }).first();
	await row.getByText(/\d+ min/).waitFor();
	const listed = min(await row.innerText());
	check(`so does the list (${listed} min)`, listed === told);
	await page.screenshot({ path: `${out}/list.png` });
} catch (e) {
	await page.screenshot({ path: `${out}/failed.png` });
	results.push(`FAIL  ${/** @type {Error} */ (e).message.split('\n').slice(0, 6).join(' ')}`);
}
await browser.close();
console.log(results.join('\n'));
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
