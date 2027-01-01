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
	// two of the same length
	for (const t of [text.replace('All about lists', 'Another one'), text])
		await page.request.post(`${B}/items?/capture`, { headers, form: { text: t, whole: '1' } });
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
		await reader
			.getByRole('button', { name: /^(Start reading|Continue reading|Read again)$/ })
			.click();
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
	check('its length stays while it is read', / of\s+21 min/.test(await clock.innerText()));
	await close();
	await page.waitForTimeout(400);
	check(`nothing changes before it is finished (${await says()} min)`, (await says()) === usual);

	await button.click();
	await reader.locator('.doc').waitFor();
	await page.waitForTimeout(500);
	await page.clock.runFor(1500);
	check(
		'begun, it goes on',
		await reader.getByRole('button', { name: 'Continue reading' }).isVisible()
	);
	await page.screenshot({ path: `${out}/continue.png` });
	await reader.locator('[data-end]').getByRole('button', { name: 'Done' }).click();
	const ask = page.locator('[data-finish]');
	await ask.getByText('Finished reading?').waitFor();
	await page.waitForTimeout(400);
	const told = (await ask.innerText()).replace(/\s+/g, ' ');
	check(`"Done" first says how it went (${told})`, /1[45] min/.test(told) && /21 min/.test(told));
	await page.screenshot({ path: `${out}/done.png` });
	await ask.getByRole('button', { name: 'Yes, finished' }).click();
	await ask.getByText(/^Finished in 1[45] min/).waitFor();
	await page.waitForTimeout(300);
	await page.screenshot({ path: `${out}/finished.png` });
	await ask.getByLabel('What did you learn?').fill('Lists keep their order.');
	await ask.getByRole('button', { name: 'Save as a note' }).click();
	await reader.waitFor({ state: 'detached' });
	await page.reload();
	await page.waitForLoadState('networkidle');
	const lengths = (await page.getByRole('button', { name: /Read all of it/ }).allInnerTexts()).map(
		(t) => Number(t.match(/(\d+) min/)?.[1])
	);
	const slow = Math.max(...lengths);
	const longest = async () =>
		Math.max(
			...(await page.getByRole('button', { name: /Read all of it/ }).allInnerTexts()).map((t) =>
				Number(t.match(/(\d+) min/)?.[1])
			)
		);
	check(`the one read keeps its length (${await says()} min)`, (await says()) === usual);
	check(`the next one takes a slow reader longer (${slow} min)`, slow >= 30 && slow <= 42);
	await page.getByRole('button', { name: 'Sticky notes' }).click();
	await page.getByText('Lists keep their order.').first().waitFor();
	check('what they learned is a note', true);
	await page.getByRole('tab', { name: /Reading/ }).click();
	await page
		.getByText(/^Finished in 1[45] min/)
		.first()
		.waitFor();
	check('the list says it is finished, and in how long', true);
	await page.getByRole('button', { name: 'Close sticky notes' }).click();
	await button.click();
	await reader.locator('.doc').waitFor();
	await page.waitForTimeout(500);
	const went = (await reader.locator('[data-went]').innerText()).replace(/\s+/g, ' ');
	check(
		`opened again, it says how it went (${went})`,
		/^Finished \w+.* in 1[45] min [67] min less than expected · \d+ words a minute$/.test(went)
	);
	await page.screenshot({ path: `${out}/went.png` });
	await reader.locator('[data-end]').scrollIntoViewIfNeeded();
	await page.waitForTimeout(300);
	check(
		'and doesn’t ask at its end whether it is done',
		(await reader.locator('[data-end]').getByRole('button').count()) === 0
	);
	await page.screenshot({ path: `${out}/went-end.png` });
	await reader.locator('[data-begin]').getByRole('button', { name: 'Read again' }).click();
	await page.waitForTimeout(1200);
	check('it begins at the top', (await pane.evaluate((e) => e.scrollTop)) === 0);
	const again = await clock.innerText();
	check(
		`read again, the time begins at 0 (${again.trim().replace(/\s+/g, ' ')})`,
		/^\s*0:0\d/.test(again)
	);
	await close();
	await page.waitForTimeout(400);
	await page.clock.install();

	// flying over it teaches nothing
	await open();
	await pane.evaluate((e) => e.scrollTo(0, 0));
	await page.waitForTimeout(100);
	await page.clock.runFor(1500);
	await go(2500, 1);
	await close();
	await page.waitForTimeout(400);
	check(`skimming changes nothing (${await longest()} min)`, (await longest()) === slow);

	await page.reload();
	await page.waitForLoadState('networkidle');
	check('it is still known another day', (await longest()) === slow);
	await page.goto(`${B}/settings?section=reading`);
	await page.waitForLoadState('networkidle');
	check('the settings say it', await page.getByText(/About 1\d\d words a minute/).isVisible());
	await page.getByText('Your pace').scrollIntoViewIfNeeded();
	await page.screenshot({ path: `${out}/settings.png` });
	await page.getByRole('switch', { name: 'Show if I’m ahead or behind' }).click();
	await page.getByRole('button', { name: 'Start over' }).click();
	await page.getByText(/220 words a minute/).waitFor();
	await page.goto(`${B}/today`);
	check('and can start it over', (await says()) === usual);
	await page.waitForLoadState('networkidle');
	await open();
	await page.clock.runFor(30_000);
	check(
		'without the race there is only the time',
		(await clock.isVisible()) &&
			!(await reader.locator('[data-race]').count()) &&
			!(await reader.locator('[data-runner]').count())
	);
} catch (e) {
	await page.screenshot({ path: `${out}/failed.png` });
	results.push(`FAIL  ${/** @type {Error} */ (e).message.split('\n').slice(0, 6).join(' ')}`);
}
await browser.close();
console.log(results.join('\n'));
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
