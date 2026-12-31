// How the app feels: menus don't push the page sideways, what folds does it softly, and the
// log is cleared from its menu.
//   pnpm exec node tests/smoke/feel.mjs [screenshot-dir]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const B = process.env.BASE ?? 'http://localhost:5173';
const out = process.argv[2] ?? 'test-results/feel';
mkdirSync(out, { recursive: true });
// with real scrollbars, as on a computer with a mouse
const browser = await chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
/** @type {string[]} */
const results = [];
/** @param {string} name @param {boolean} cond */
const check = (name, cond) => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
const page = await browser.newPage({
	viewport: { width: 1360, height: 700 },
	colorScheme: 'dark'
});
page.setDefaultTimeout(15_000);
page.on('pageerror', (e) => results.push(`FAIL  page error: ${e.message}`));

/** The width of the scrollbar, and where the top bar ends. */
const edge = () =>
	page.evaluate(
		() =>
			`${innerWidth - document.documentElement.clientWidth} ${document.querySelector('header')?.getBoundingClientRect().right} ${getComputedStyle(document.body).overflowY}`
	);
/** Its heights while it opens or closes. @param {import('playwright').Locator} fold @param {() => Promise<void>} act */
async function heights(fold, act) {
	const el = await fold.elementHandle();
	const seen = page.evaluate(async (e) => {
		/** @type {number[]} */
		const all = [];
		const start = performance.now();
		while (performance.now() - start < 900) {
			all.push(Math.round(e?.getBoundingClientRect().height ?? 0));
			await new Promise((r) => requestAnimationFrame(r));
		}
		return [...new Set(all)];
	}, el);
	await act();
	return seen;
}

try {
	await page.goto(`${B}/register`);
	await page.fill('input[name=name]', 'Feel');
	await page.fill('input[name=email]', `feel-${Date.now()}@example.com`);
	await page.fill('input[name=password]', 'password123');
	await page.click('button:has-text("Create account")');
	await page.waitForURL('**/today');
	await page.locator('[data-guided-tour]').waitFor();
	await page.keyboard.press('Escape');

	await page.goto(`${B}/roadmap/new?start=empty`);
	await page.waitForLoadState('networkidle');
	const stops = page.locator('textarea[data-stop]');
	await stops.first().fill('One');
	for (let i = 2; i < 14; i++) {
		await stops.last().press('Enter');
		await page.keyboard.type(`Stop ${i}`);
	}
	await page.getByLabel('Name', { exact: true }).fill('A long road');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await page.waitForURL(/\/roadmap\/[0-9a-f-]{36}$/);
	await page.waitForLoadState('networkidle');
	const side = page.getByRole('complementary', { name: 'This stop' });
	await side.getByRole('checkbox', { name: 'One' }).click();
	await page
		.getByRole('dialog')
		.getByRole('button', { name: /^Move on/ })
		.click();
	await page.getByRole('dialog').waitFor({ state: 'detached' });
	const before = await edge();
	check(`the page scrolls (${before})`, !before.startsWith('0 '));
	await page.getByRole('main').getByRole('button', { name: /^More/ }).first().click();
	await page.getByRole('menu').waitFor();
	const during = await edge();
	check(`a menu leaves the page where it is (${during})`, before === during);
	await page.screenshot({ path: `${out}/menu.png` });
	await page.keyboard.press('Escape');

	await page.goto(`${B}/activity`);
	await page.waitForLoadState('networkidle');
	const line = page.getByRole('main').locator('button[aria-expanded]:has(+ [data-fold])').first();
	if (await line.count()) {
		const fold = page.locator('[data-fold]').first();
		const closing = await heights(fold, () => line.click());
		check(`it closes softly (${closing.length} heights)`, closing.length > 4);
		check('closed, nothing in it can be seen', !(await fold.isVisible()));
		const opening = await heights(fold, () => line.click());
		check(`and opens softly (${opening.length} heights)`, opening.length > 4);
	} else check('the log has something to fold', false);
	await page.screenshot({ path: `${out}/activity.png` });
	await page.emulateMedia({ colorScheme: 'light' });
	await page.screenshot({ path: `${out}/light.png` });
	await page
		.locator('aside')
		.first()
		.screenshot({ path: `${out}/sidebar.png` });

	await page.getByRole('button', { name: 'More for the log' }).click();
	await page.getByRole('menuitem', { name: 'Clear the log' }).click();
	await page.getByRole('button', { name: 'Clear it' }).click();
	await page.getByText('Nothing done yet').waitFor();
	check('the log is cleared from its menu', true);
} catch (e) {
	await page.screenshot({ path: `${out}/failed.png` });
	results.push(`FAIL  ${/** @type {Error} */ (e).message.split('\n').slice(0, 6).join(' ')}`);
}
await browser.close();
console.log(results.join('\n'));
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
