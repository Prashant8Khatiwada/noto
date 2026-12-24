// Writing a roadmap in a real browser: keys, a pasted list, ticking, a project of it.
//   BASE=http://localhost:5173 node tests/smoke/own-roadmap.mjs
import { chromium } from 'playwright';

const B = process.env.BASE ?? 'http://localhost:5173';
let failed = 0;
const check = (name, good, got = '') => {
	console.log(`${good ? 'PASS' : 'FAIL'}  ${name}${good ? '' : `  (got: ${got})`}`);
	if (!good) failed++;
};
const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
p.setDefaultTimeout(8000);
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
const go = async (u) => {
	await p.goto(B + u);
	await p.waitForLoadState('networkidle');
};
await go('/register');
await p.fill('input[name=name]', 'Own Road');
await p.fill('input[name=email]', `own-road-${Date.now()}@example.com`);
await p.fill('input[name=password]', 'password123');
await p.click('button:has-text("Create account")');
await p.waitForURL('**/today');

await go('/roadmap/new');
const lines = p.locator('input[data-line]');
const written = async () => {
	const all = await lines.all();
	const each = all.map(async (l) => {
		const level = ['Stage', 'Topic', 'Step'].indexOf((await l.getAttribute('aria-label')) ?? '');
		return `${level}${await l.inputValue()}`;
	});
	return (await Promise.all(each)).join(' ');
};
const key = (/** @type {string} */ k) => p.keyboard.press(k);
await lines.first().click();
await p.keyboard.type('A');
await key('Tab');
check('the first line stays a stage', (await written()) === '0A', await written());
await lines.first().click();
for (const k of ['Enter', 'Tab']) await key(k);
await p.keyboard.type('B');
for (const k of ['Enter', 'Tab']) await key(k);
await p.keyboard.type('C');
check('Tab goes a level in', (await written()) === '0A 1B 2C', await written());
for (const k of ['Enter', 'Enter', 'Enter']) await key(k);
await p.keyboard.type('D');
check('Enter on an empty line steps out', (await written()) === '0A 1B 2C 0D', await written());
await key('Alt+ArrowUp');
check('Alt and an arrow move a line', (await written()) === '0D 0A 1B 2C', await written());
await p.locator('input[data-line]').nth(2).click();
await key('Shift+Enter');
await p.waitForTimeout(100);
await p.keyboard.type('About B\nhttps://example.com/b');
await key('Escape');
await p.waitForTimeout(100);
const back = await p.locator('input[data-line]:focus').inputValue();
check('an explanation, and back to its line', back === 'B', back);
await lines.nth(3).click();
await key('End');
await key('Enter');
await p.evaluate(() => {
	const data = new DataTransfer();
	data.setData('text/plain', '# E\n- F\n  - G\n# H');
	document.activeElement.dispatchEvent(
		new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })
	);
});
await p.waitForTimeout(200);
check(
	'a pasted list keeps its levels',
	(await written()) === '0D 0A 1B 2C 0E 1F 2G 0H',
	await written()
);

await p.getByRole('link', { name: 'Today', exact: true }).first().click();
const leave = p.getByText('Leave without saving?');
await leave.waitFor();
await key('Escape');
await leave.waitFor({ state: 'hidden' });
check('leaving asks first', p.url().endsWith('/roadmap/new'), p.url());

await p.getByLabel('Name', { exact: true }).fill('Alphabet');
await p.getByRole('button', { name: 'Save the roadmap' }).click();
await p.waitForURL(/\/roadmap\/[0-9a-f-]{36}$/);
const road = new URL(p.url()).pathname;
await p.getByRole('checkbox', { name: 'D', exact: true }).click();
await p.getByRole('link', { name: 'https://example.com/b' }).waitFor();
check('ticking a stage opens the next, with its explanation', true);
await p.getByRole('checkbox', { name: 'C', exact: true }).click();
await p.getByRole('heading', { name: 'E', exact: true }).waitFor();
check('its last step finishes a stage', true);

await p.getByRole('link', { name: 'Make a project of it' }).click();
await p.waitForURL('**/projects?from=*');
const name = await p.getByLabel('Name', { exact: true }).inputValue();
check('a project of it, by the same name', name === 'Alphabet', name);
await p.getByRole('button', { name: 'Create project' }).click();
await p.waitForURL('**/projects/alphabet');
await go('/projects/alphabet?view=roadmap');
await p.getByRole('checkbox', { name: 'G', exact: true }).click();
await p.getByRole('heading', { name: 'H', exact: true }).waitFor();
await go(road);
check('the same road in both places', await p.getByText('3 of 4 done').isVisible());
check('no page errors', !errors.length, errors.join('; '));
await browser.close();
process.exit(failed ? 1 : 0);
