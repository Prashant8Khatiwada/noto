// The time a text takes follows how fast somebody reads, with the clock turned by hand.
//   pnpm exec node tests/smoke/reading-pace.mjs [screenshot-dir]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const B = process.env.BASE ?? 'http://localhost:5173';
const out = process.argv[2] ?? 'test-results/reading-pace';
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
	await page.fill('input[name=email]', `pace-${who}-${Date.now()}@example.com`);
	await page.fill('input[name=password]', 'password123');
	await page.click('button:has-text("Create account")');
	await page.waitForURL('**/today');
	await page.locator('[data-guided-tour]').waitFor();
	await page.keyboard.press('Escape');
	return page;
}
const filler = 'Lists keep things in order, and you can change them whenever you like. ';
const text = ['# All about lists', ...Array.from({ length: 60 }, () => filler.repeat(6))].join(
	'\n\n'
);
const page = await signUp('me');
try {
	await page.request.post(`${B}/items?/capture`, { headers, form: { text, whole: '1' } });
	await page.goto(`${B}/today`);
	await page.waitForLoadState('networkidle');
	const button = page.getByRole('button', { name: /Read all of it/ }).first();
	const says = async () => Number((await button.innerText()).match(/(\d+) min/)?.[1]);
	const usual = await says();
	check(`at first as long as for anybody (${usual} min)`, usual === 21);
	await page.clock.install();
	const reader = page.locator('[data-reader]');
	const pane = reader.locator('[data-reading]');
	const open = async () => {
		await button.click();
		await reader.locator('.doc').waitFor();
		await page.waitForTimeout(500);
		await page.clock.runFor(1500);
		await reader.getByRole('button', { name: 'Start reading' }).click();
		await page.clock.runFor(1200);
	};
	const close = () => reader.getByRole('button', { name: 'Close' }).click();
	/** Reads on at a pace. @param {number} wpm @param {number} minutes */
	const go = async (wpm, minutes) => {
		const perWord = await pane.evaluate((e) => {
			const doc = /** @type {HTMLElement} */ (e.querySelector('.doc'));
			return doc.offsetHeight / (doc.textContent ?? '').split(/\s+/).length;
		});
		for (let s = 0; s < minutes * 60; s += 20) {
			await pane.evaluate((e, by) => e.scrollBy(0, by), (perWord * wpm) / 3);
			await page.clock.runFor(20_000);
		}
	};
	await open();
	const clock = reader.locator('[data-spent]');
	const before = await clock.innerText();
	const says0 = () => reader.locator('[data-race]').innerText();
	check(`it begins on pace (${await says0()})`, (await says0()) === 'on pace');
	await page.clock.runFor(42_000);
	check(
		`and is soon behind who doesn't go on (${await says0()})`,
		/^[34]0 sec behind$/.test(await says0())
	);
	await go(110, 14);
	const after = await clock.innerText();
	// the dot slides there
	await page.waitForTimeout(1300);
	const race = await reader.locator('[data-race]').innerText();
	const spots = await reader.evaluate((e) => {
		const width = e.getBoundingClientRect().width;
		const at = (/** @type {string} */ q) => e.querySelector(q)?.getBoundingClientRect();
		return [
			(at('[data-far]')?.width ?? 0) / width,
			((at('[data-runner]')?.left ?? 0) - e.getBoundingClientRect().left) / width
		];
	});
	check(
		`a slow reader is behind the time (${race}; ${spots.map((n) => n.toFixed(2)).join(' / ')})`,
		/^[4-8] min behind/.test(race) && spots[0] < spots[1]
	);
	await reader.locator('[data-runner]').hover({ force: true });
	await page.clock.runFor(500);
	const tip = page.locator('[data-runner-says]');
	await tip.waitFor();
	check('the dot says what it is', /The dot is your time/.test(await tip.innerText()));
	await page.waitForTimeout(300);
	await page.screenshot({ path: `${out}/race.png` });
	await page.mouse.move(700, 600);
	await page.clock.runFor(500);
	check(
		`the open text keeps its time (${before.trim().replace(/\s+/g, ' ')} / ${after.trim().replace(/\s+/g, ' ')})`,
		/ of\s+21 min/.test(after)
	);
	await close();
	await page.waitForTimeout(400);
	const slow = await says();
	check(`the next one takes a slow reader longer (${slow} min)`, slow >= 30 && slow <= 42);
	const listed = async () => {
		await page.getByRole('button', { name: 'Sticky notes' }).click();
		await page.getByRole('tab', { name: /Reading/ }).click();
		const said = await page
			.getByText(/of \d+ min/)
			.first()
			.innerText();
		await page.getByRole('button', { name: 'Close sticky notes' }).click();
		return Number(said.match(/of (\d+) min/)?.[1]);
	};
	check('the list says the same', (await listed()) === slow);

	// flying over it teaches nothing
	await open();
	await pane.evaluate((e) => e.scrollTo(0, 0));
	await page.waitForTimeout(100);
	await page.clock.runFor(1500);
	await go(2500, 1);
	await close();
	await page.waitForTimeout(400);
	check(`skimming changes nothing (${await says()} min)`, (await says()) === slow);

	await page.reload();
	await page.waitForLoadState('networkidle');
	check('it is still known another day', (await says()) === slow);
	await page.goto(`${B}/settings?section=reading`);
	await page.waitForLoadState('networkidle');
	check('the settings say it', await page.getByText(/About 1\d\d words a minute/).isVisible());
	await page.getByText('Your pace').scrollIntoViewIfNeeded();
	await page.screenshot({ path: `${out}/settings.png` });
	await page.getByRole('button', { name: 'Start over' }).click();
	await page.getByText(/220 words a minute/).waitFor();
	await page.goto(`${B}/today`);
	check('and can start it over', (await says()) === usual);
} catch (e) {
	await page.screenshot({ path: `${out}/failed.png` });
	results.push(`FAIL  ${/** @type {Error} */ (e).message.split('\n').slice(0, 6).join(' ')}`);
}
await browser.close();
console.log(results.join('\n'));
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
