// Every line can be changed and deleted, whatever it is and wherever it shows.
//   pnpm exec node tests/smoke/edit-lines.mjs [screenshot-dir]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const B = process.env.BASE ?? 'http://localhost:5173';
const out = process.argv[2] ?? 'test-results/edit-lines';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
/** @type {string[]} */
const results = [];
/** @param {string} name @param {boolean} cond */
const check = (name, cond) => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
const page = await browser.newPage({
	viewport: { width: 1360, height: 900 },
	colorScheme: 'dark'
});
page.setDefaultTimeout(12_000);
page.on('pageerror', (e) => results.push(`FAIL  page error: ${e.message}`));

const main = page.getByRole('region', { name: 'Timeline' });
/** @param {string} text */
const row = (text) => main.locator('li.group\\/item', { hasText: text }).first();
/** @param {string} text @param {string | RegExp} what */
async function choose(text, what) {
	await row(text).getByRole('button', { name: 'More actions' }).click();
	await page.getByRole('menuitem', { name: what }).click();
}

try {
	await page.goto(`${B}/register`);
	await page.fill('input[name=name]', 'Editor');
	await page.fill('input[name=email]', `edit-${Date.now()}@example.com`);
	await page.fill('input[name=password]', 'password123');
	await page.click('button:has-text("Create account")');
	await page.waitForURL('**/today');
	await page.locator('[data-guided-tour]').waitFor();
	await page.keyboard.press('Escape');
	/** @param {string} text */
	const capture = (text) =>
		page.request.post(`${B}/items?/capture`, {
			form: { text, threadId: '' },
			headers: { origin: B, 'x-sveltekit-action': 'true' }
		});
	await page.request.post(`${B}/projects?/create`, {
		form: { title: 'Engineering' },
		headers: { origin: B, 'x-sveltekit-action': 'true' }
	});
	await capture('[] Python backnd #Engineering\n  Asnc\n  Not needed\n  Extra');
	await capture('[] Throw away #Engineering');
	await capture('? Which editr #Engineering');
	await page.goto(`${B}/projects/engineering`);
	await page.waitForLoadState('networkidle');

	const dots = row('Python backnd').getByRole('button', { name: 'More actions' });
	await page.mouse.move(5, 5);
	check(
		'the menu is seen without pointing at the line',
		(await dots.evaluate((e) => getComputedStyle(e).opacity)) === '1'
	);
	await page.screenshot({ path: `${out}/rows.png` });

	// on the road, so its line there has to follow
	await choose('Python backnd', 'Put on the roadmap');
	await page.getByText('On the roadmap').first().waitFor();
	await page.waitForLoadState('networkidle');
	await choose('Python backnd', 'Edit');
	const form = main.getByRole('form', { name: 'Edit' });
	await form.getByRole('textbox', { name: 'Text' }).click();
	await page.keyboard.press('ControlOrMeta+a');
	await page.keyboard.type('Python backend');
	await form.getByLabel('Step 1', { exact: true }).fill('Async');
	await form.getByRole('button', { name: 'Remove step 2' }).click();
	await page.screenshot({ path: `${out}/edit.png` });
	await form.getByRole('button', { name: 'Save' }).click();
	await form.waitFor({ state: 'detached' });
	const changed = await row('Python backend').innerText();
	check(
		'a to-do and its steps are changed',
		changed.includes('Async') && !changed.includes('Not needed')
	);

	await choose('Which editr', 'Edit');
	await form.getByRole('textbox', { name: 'Text' }).click();
	await page.keyboard.press('ControlOrMeta+a');
	await page.keyboard.type('Which editor');
	await page.keyboard.press('Enter');
	await form.waitFor({ state: 'detached' });
	check('a question too, with Enter', await row('Which editor').isVisible());

	await choose('Throw away', 'Delete');
	check('an open to-do is deleted', (await main.getByText('Throw away').count()) === 0);
	await page.getByRole('button', { name: 'Undo' }).click();
	check('and comes back with Undo', await row('Throw away').isVisible());

	await page.goto(`${B}/projects/engineering?view=roadmap`);
	await page.waitForLoadState('networkidle');
	const road = await page.getByRole('main').innerText();
	check(
		'its line on the roadmap says the same',
		road.includes('Python backend') &&
			road.includes('Async') &&
			!/backnd|Asnc|Not needed/.test(road)
	);

	// deleted right on the roadmap: a step, but not the only stop
	const stop = page.getByRole('complementary', { name: 'This stop' });
	await stop.getByRole('button', { name: 'More for Extra' }).click();
	await page.screenshot({ path: `${out}/road-step.png` });
	await page.getByRole('menuitem', { name: 'Delete' }).click();
	await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
	await page.getByText('Step deleted').waitFor();
	check(
		'a step is deleted right on the roadmap',
		!(await stop.innerText()).includes('Extra') && (await stop.innerText()).includes('Async')
	);
	await stop.getByRole('button', { name: 'More for Python backend' }).click();
	await page.getByRole('menuitem', { name: 'Delete this stop' }).click();
	await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
	await page.getByText('the only stop').waitFor();
	check('the only stop stays, and says why', await stop.getByText('Async').isVisible());

	// and in the roadmap's own editor
	await page.screenshot({ path: `${out}/road.png` });
	await page.getByRole('link', { name: 'Edit the roadmap' }).click();
	await page.waitForURL(/\/edit/);
	await page.waitForLoadState('networkidle');
	await page.screenshot({ path: `${out}/editor.png` });
	await page.getByRole('button', { name: 'More for Async' }).click();
	await page.screenshot({ path: `${out}/editor-step.png` });
	await page.getByRole('menuitem', { name: 'Remove' }).click();
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await page.waitForURL((u) => !u.pathname.endsWith('/edit'));
	await page.waitForLoadState('networkidle');
	check(
		'a step is removed in the roadmap editor',
		!(await page.getByRole('main').innerText()).includes('Async')
	);

	await page.goto(`${B}/projects/engineering`);
	await page.waitForLoadState('networkidle');
	await choose('Python backend', /^Delete/);
	const ask = page.getByRole('alertdialog');
	check('one on the roadmap asks first', await ask.getByText('from the roadmap too').isVisible());
	await ask.getByRole('button', { name: 'Delete' }).click();
	await page.waitForTimeout(5800);
	await page.reload();
	await page.waitForLoadState('networkidle');
	check('and is gone after', (await main.locator('li.group\\/item').count()) === 2);
} catch (e) {
	await page.screenshot({ path: `${out}/failed.png` });
	results.push(`FAIL  ${/** @type {Error} */ (e).message.split('\n').slice(0, 6).join(' ')}`);
}
await browser.close();
console.log(results.join('\n'));
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
