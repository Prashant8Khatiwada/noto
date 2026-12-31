// Points and the streak in a real browser: a tick begins one, finishing a stop asks how to go
// on, a written page counts up, and a streak that broke is brought back.
//   pnpm exec node tests/smoke/streaks.mjs [screenshot-dir]
import { chromium } from 'playwright';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';

const B = process.env.BASE ?? 'http://localhost:5173';
const out = process.argv[2] ?? 'test-results/streaks';
mkdirSync(out, { recursive: true });
/** @param {string} sql */
const q = (sql) =>
	execFileSync('psql', ['-d', process.env.DB ?? 'noto_dev', '-Atc', sql])
		.toString()
		.trim();
const browser = await chromium.launch();
/** @type {string[]} */
const results = [];
/** @type {string[]} */
const errors = [];
/** @param {string} name @param {boolean} cond */
const check = (name, cond) => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}`);

try {
	const ctx = await browser.newContext({
		viewport: { width: 1360, height: 900 },
		colorScheme: 'dark'
	});
	const page = await ctx.newPage();
	page.setDefaultTimeout(15_000);
	page.on('pageerror', (e) => errors.push(e.message));
	const email = `streak-${Date.now()}@example.com`;
	await page.goto(`${B}/register`);
	await page.fill('input[name=name]', 'Walker');
	await page.fill('input[name=email]', email);
	await page.fill('input[name=password]', 'password123');
	await page.click('button:has-text("Create account")');
	await page.waitForURL('**/today');
	await page.locator('[data-guided-tour]').waitFor();
	await page.keyboard.press('Escape');
	const user = q(`select id from "User" where email='${email}'`);

	await page.goto(`${B}/roadmap/new?start=empty`);
	await page.waitForLoadState('networkidle');
	const stops = page.locator('textarea[data-stop]');
	await stops.first().fill('Install Python');
	for (const name of ['Write a first program', 'Build something small']) {
		await stops.last().press('Enter');
		await page.keyboard.type(name);
	}
	await page.getByLabel('Name', { exact: true }).fill('Learn Python');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await page.waitForURL(/\/roadmap\/[0-9a-f-]{36}$/);
	await page.waitForLoadState('networkidle');
	const road = page.url();

	const top = page.getByRole('button', { name: /^Streak:/ });
	const says = () => top.getAttribute('aria-label');
	/** @param {string} label */
	const stands = (label) =>
		page
			.getByRole('button', { name: label, exact: true })
			.waitFor({ timeout: 5000 })
			.then(
				() => true,
				() => false
			);
	const side = page.getByRole('complementary', { name: 'This stop' });
	const popup = page.getByRole('dialog');
	const news = page.locator('[data-news]');
	check('it starts at nothing', (await says()) === 'Streak: 0 days in a row. 0 points');

	await side.getByRole('checkbox', { name: 'Install Python' }).click();
	await popup.getByText('Stop 1 of 3').waitFor();
	check('a finished stop asks how to go on', await popup.getByText('+10').isVisible());
	await page.waitForTimeout(300);
	await page.screenshot({ path: `${out}/moment-early.png` });
	await page.waitForTimeout(1300);
	await page.screenshot({ path: `${out}/moment.png` });
	await popup.getByRole('button', { name: 'Move on without points' }).click();
	await news.getByText('A streak begins').waitFor();
	await page.waitForTimeout(400);
	await page.screenshot({ path: `${out}/begins.png` });
	check(
		'a tick makes the day count, without points',
		await stands('Streak: 1 day so far. 0 points')
	);
	check(
		'the next stop is open',
		await side.getByRole('checkbox', { name: 'Write a first program' }).isEnabled()
	);
	check(
		'and one can still write about the last',
		await side.getByRole('link', { name: 'Write about it' }).isVisible()
	);

	// from Today it's the same moment
	await page.goto(`${B}/today`);
	await page.waitForLoadState('networkidle');
	const card = page.getByRole('region', { name: 'Your streak' });
	check('Today says that it counts', await card.getByText('Today counts.').isVisible());
	await page.screenshot({ path: `${out}/today.png`, fullPage: true });
	await page.getByRole('button', { name: 'Mark as done' }).first().click();
	await popup.getByText('Stop 2 of 3').waitFor();
	check('a stop ticked on Today asks too', true);
	await popup.getByRole('link', { name: 'Write about it' }).click();
	await page.waitForURL(/\/journal\/new/);
	await page.waitForLoadState('networkidle');
	await page.getByRole('button', { name: /^Start with an empty page/ }).click();
	await page.getByRole('textbox', { name: 'Your page' }).click();
	await page.keyboard.type(
		'I printed my own name, then asked for another one and greeted whoever it was. It took one evening and two mistakes.'
	);
	await page.getByRole('button', { name: 'Save the page' }).click();
	await page.waitForURL(/\/journal\/[0-9a-f-]{36}$/);
	await news.getByText('+10 points').waitFor();
	await page.waitForTimeout(450);
	await page.screenshot({ path: `${out}/points.png` });
	check('a page counts up its points', await stands('Streak: 1 day so far. 10 points'));

	// days gone by: four in a row, then three missed
	/** @param {string} days */
	const history = (days) => {
		q(`delete from "StreakDay" where "userId"='${user}'`);
		q(
			`insert into "StreakDay" ("userId", day, moved) select '${user}', (now() at time zone '${zone}')::date - d, true from unnest(array[${days}]) d`
		);
	};
	const zone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
	history('3,4,5,6');
	await page.goto(`${B}/today`);
	await page.waitForLoadState('networkidle');
	check('two days off are forgiven', (await says()) === 'Streak: 4 days in a row. 10 points');
	check(
		'on the last one it says so',
		await card.getByText('Tick a step today to keep it.').isVisible()
	);
	check(
		'with the next step',
		await card.getByRole('link', { name: 'Build something small' }).isVisible()
	);
	history('4,5,6,7');
	await page.reload();
	await page.waitForLoadState('networkidle');
	check('a third breaks it', (await says()) === 'Streak: 0 days in a row. 10 points');
	await page.waitForTimeout(300);
	await page.screenshot({ path: `${out}/broken.png` });
	await card.getByRole('button', { name: /Restore it/ }).click();
	check('a restore brings it back', await stands('Streak: 4 days in a row. 10 points'));
	await top.click();
	await page.getByText('0 restores').waitFor();
	check('and is used up', await page.getByText('90 more points').isVisible());
	await page.waitForTimeout(400);
	await page.screenshot({ path: `${out}/menu.png` });
	await page.keyboard.press('Escape');
	history('5,6,7');
	q(
		`insert into "StreakDay" ("userId", day, restored) values ('${user}', (now() at time zone '${zone}')::date - 40, true)`
	);
	await page.reload();
	await page.waitForLoadState('networkidle');
	check(
		'without one left it says what brings one',
		(await card.getByText('90 more points').isVisible()) &&
			!(await card.getByRole('button', { name: /Restore/ }).count())
	);
	const forced = await page.evaluate(async () => {
		const res = await fetch('/journal?/restore', {
			method: 'POST',
			body: new FormData(),
			headers: { 'x-sveltekit-action': 'true' }
		});
		return res.text();
	});
	check('and the server says no', forced.includes('No restores left'));

	// the last stop, on a phone
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto(road);
	await page.waitForLoadState('networkidle');
	await side.getByRole('checkbox', { name: 'Build something small' }).click();
	await popup.getByText('You got there').waitFor();
	await page.waitForTimeout(1600);
	await page.screenshot({ path: `${out}/phone-moment.png` });
	await popup.getByRole('button', { name: 'Finish without points' }).click();
	await page.emulateMedia({ colorScheme: 'light' });
	for (const [name, path] of Object.entries({ road, today: `${B}/today` })) {
		await page.goto(path);
		await page.waitForLoadState('networkidle');
		check(
			`phone, ${name}: nothing sticks out`,
			await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)
		);
		await page.screenshot({ path: `${out}/phone-${name}.png` });
	}
	await top.click();
	await page.waitForTimeout(400);
	await page.screenshot({ path: `${out}/phone-menu.png` });
} catch (e) {
	check(`it runs to the end: ${e instanceof Error ? e.message : String(e)}`, false);
}
check(`no errors in the page ${errors.join(' | ')}`, !errors.length);
await browser.close();
console.log(results.join('\n'));
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
