// The journal in a real browser: finish a stop, answer the questions, read the page, make the
// pictures. Nobody else may see any of it.
//   pnpm exec node tests/smoke/journal.mjs [screenshot-dir]
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const B = process.env.BASE ?? 'http://localhost:5173';
const out = process.argv[2] ?? 'test-results/journal';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
/** @type {string[]} */
const results = [];
/** @type {string[]} */
const errors = [];
/** @param {string} name @param {boolean} cond */
const check = (name, cond) => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
/** Which way to write it. @param {import('playwright').Page} p @param {RegExp} name */
const way = (p, name) => p.getByRole('button', { name }).click();
const ASK = /^Answer a few questions/;
const EMPTY = /^Start with an empty page/;
/** @param {string} who */
const signUp = async (who) => {
	const ctx = await browser.newContext({
		viewport: { width: 1360, height: 900 },
		colorScheme: 'dark'
	});
	const page = await ctx.newPage();
	page.setDefaultTimeout(15_000);
	page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`));
	await page.goto(`${B}/register`);
	await page.fill('input[name=name]', 'Writer');
	await page.fill('input[name=email]', `journal-${who}-${Date.now()}@example.com`);
	await page.fill('input[name=password]', 'password123');
	await page.click('button:has-text("Create account")');
	await page.waitForURL('**/today');
	await page.locator('[data-guided-tour]').waitFor();
	await page.keyboard.press('Escape');
	return page;
};

try {
	const [page, other] = await Promise.all([signUp('me'), signUp('other')]);
	await page.goto(`${B}/journal`);
	check(
		'an empty journal says how it starts',
		await page.getByText('Your journal starts').isVisible()
	);

	await page.goto(`${B}/roadmap/new?start=empty`);
	await page.waitForLoadState('networkidle');
	const stops = page.locator('textarea[data-stop]');
	await stops.first().fill('Install Python');
	for (const name of ['Write a first program', 'Read about lists', 'Build something small']) {
		await stops.last().press('Enter');
		await page.keyboard.type(name);
	}
	await page.getByLabel('Name', { exact: true }).fill('Learn Python');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await page.waitForURL(/\/roadmap\/[0-9a-f-]{36}$/);
	await page.waitForLoadState('networkidle');
	const road = page.url();
	const side = page.getByRole('complementary', { name: 'This stop' });
	check(
		'nothing to write before a stop is reached',
		!(await side.getByText('Write about').count())
	);
	await side.getByRole('checkbox', { name: 'Install Python' }).click();
	const ask = page.getByRole('dialog').getByRole('link', { name: 'Write about it' });
	await ask.waitFor();
	const standing = page.getByRole('button', { name: /^Streak:/ });
	check(
		'a tick gives no points, but a day',
		(await standing.getAttribute('aria-label')) === 'Streak: 1 day so far. 0 points'
	);
	await page.waitForTimeout(1600);
	await page.screenshot({ path: `${out}/moment.png` });
	check(
		'the next stop is open at once',
		await side.getByText('Write a first program').first().isVisible()
	);
	await page.screenshot({ path: `${out}/road.png` });
	await ask.click();
	await page.waitForURL(/\/journal\/new/);
	await page.waitForLoadState('networkidle');

	const writing = page.url();
	await page.waitForTimeout(400);
	await page.screenshot({ path: `${out}/ways.png` });
	await way(page, ASK);
	const box = page.locator('#answer');
	const sheet = page.locator('[data-journal-sheet]');
	const next = page.getByRole('button', { name: 'Next' });
	const question = page.locator('label[for=answer]');
	const first = await question.innerText();
	await page.getByRole('button', { name: 'Ask me something else' }).click();
	check('a question can be swapped', (await question.innerText()) !== first);
	await box.fill('I had wanted to do this for years and never got further than the first page.');
	check('the page grows while writing', await sheet.getByText('never got further').isVisible());
	await next.click();
	await box.fill(
		'I installed it, broke it, and installed it again. Then I printed my own name. ' +
			'It took the whole evening, and I would do it again tomorrow. '.repeat(5)
	);
	await page.reload();
	await page.waitForLoadState('networkidle');
	check('a reload loses nothing', await sheet.getByText('printed my own name').isVisible());
	await sheet.getByRole('button', { name: 'Change: how it began' }).click();
	check('a part leads back to its question', (await box.inputValue()).startsWith('I had wanted'));
	await box.press('Meta+Enter');
	await next.click();
	await box.fill('The PATH. I still do not fully know what it is.');
	await next.click();
	await page.getByRole('button', { name: 'Skip' }).click();
	await box.fill('Start before you feel ready.');
	await next.click();
	await box.fill('The day it said hello');
	await page.screenshot({ path: `${out}/writing.png` });
	await next.click();
	const shot = await page.screenshot({ clip: { x: 300, y: 100, width: 800, height: 600 } });
	await page
		.locator('form[aria-label=Questions] input[type=file]')
		.setInputFiles({ name: 'me.png', mimeType: 'image/png', buffer: shot });
	await page.getByRole('img', { name: 'From the way' }).waitFor();
	await page.screenshot({ path: `${out}/photo.png` });
	await page.getByRole('button', { name: 'Save the page' }).click();
	await page.waitForURL(/\/journal\/[0-9a-f-]{36}$/);
	await page.waitForLoadState('networkidle');
	const url = page.url();
	check(
		'it is a page with its own title',
		await page.getByRole('heading', { name: 'The day it said hello' }).isVisible()
	);
	check('and earned its points', await page.getByText('10 points', { exact: true }).isVisible());
	const picture = page.getByRole('img', { name: /Your page as a picture/ });
	await picture.evaluate((/** @type {HTMLImageElement} */ i) => i.decode());
	await page.waitForTimeout(500);
	await page.screenshot({ path: `${out}/page.png`, fullPage: true });

	// the pictures: each shape, with and without the photo
	const sizes = {
		square: [1080, 1080],
		tall: [1080, 1350],
		story: [1080, 1920],
		wide: [1200, 675]
	};
	const looks = ['paper', 'night', 'sun', 'paper'];
	await Promise.all(
		Object.entries(sizes).flatMap(([shape, [w, h]], i) =>
			[0, 1].map(async (photo) => {
				const res = await page.request.get(
					`${url}/picture.png?shape=${shape}&look=${looks[i]}&photo=${photo}${i % 2 ? '&say=did-day' : ''}`
				);
				const png = await res.body();
				writeFileSync(`${out}/card-${shape}-${photo}.png`, png);
				check(
					`picture: ${shape}, photo ${photo}`,
					res.ok() && png.readUInt32BE(16) === w && png.readUInt32BE(20) === h
				);
			})
		)
	);
	await page.getByText('Story', { exact: true }).click();
	await page.waitForFunction(() =>
		document.querySelector('img[alt^="Your page"]')?.getAttribute('src')?.includes('shape=story')
	);
	check('the picture follows the choice', true);
	const [saved] = await Promise.all([
		page.waitForEvent('download'),
		page.getByRole('link', { name: 'Save the picture' }).click()
	]);
	check('it is saved under its title', saved.suggestedFilename() === 'The day it said hello.png');

	// only its writer
	const theirs = await Promise.all(
		[url, `${url}/edit`, `${url}/picture.png`].map((u) => other.request.get(u))
	);
	check(
		'nobody else can see it',
		theirs.every((r) => r.status() === 404)
	);
	check('nor write about this stop', (await other.request.get(writing)).status() === 404);

	// someone walking along has a journal of their own, and the owner isn't told
	const form = { headers: { origin: B, 'x-sveltekit-action': 'true' }, form: { x: '1' } };
	await page.request.post(`${road}?/invite`, form);
	const invited = (await (await page.request.get(road)).text()).match(/\/walk\/[\w-]{16,}/)?.[0];
	await other.goto(`${B}${invited}`);
	await other.waitForLoadState('networkidle');
	if (!/\/roadmap\/walk\//.test(other.url()))
		await other
			.getByRole('button', { name: /walk|come|join/i })
			.first()
			.click();
	await other.waitForURL(/\/roadmap\/walk\//);
	await other.waitForLoadState('networkidle');
	const ahead = await other.request.get(writing, { maxRedirects: 0 });
	check('a stop has to be reached first', ahead.status() === 303);
	const beside = other.getByRole('complementary', { name: 'This stop' });
	await beside.getByRole('checkbox', { name: 'Install Python' }).click();
	await other.getByRole('dialog').getByRole('link', { name: 'Write about it' }).click();
	await other.waitForURL(/\/journal\/new/);
	await other.waitForLoadState('networkidle');
	await way(other, ASK);
	await other.locator('#answer').fill('This is what the one walking along wrote.');
	await other.getByRole('button', { name: 'The photo' }).click();
	await other.getByRole('button', { name: 'Save the page' }).click();
	await other.waitForURL(/\/journal\/[0-9a-f-]{36}$/);
	check('who walks along writes their own', other.url() !== url);
	check('and the owner can’t read it', (await page.request.get(other.url())).status() === 404);

	// a stop not reached, a page without substance
	await page.goto(road);
	await page.waitForLoadState('networkidle');
	check('the road counts them', await page.getByRole('link', { name: '10 points' }).isVisible());
	await side.getByRole('checkbox', { name: 'Write a first program' }).click();
	await page.getByRole('dialog').getByRole('link', { name: 'Write about it' }).click();
	await page.waitForURL(/\/journal\/new/);
	await page.waitForLoadState('networkidle');
	await way(page, ASK);
	await box.fill('good good good good good good good good good good good good good good good');
	await page.getByRole('button', { name: 'The photo' }).click();
	await page.getByRole('button', { name: 'Save the page' }).click();
	await page.waitForURL(/\/journal\/[0-9a-f-]{36}$/);
	check(
		'empty words are kept, without points',
		!(await page.getByText('10 points', { exact: true }).count())
	);

	// written freely: what was answered goes along, and the buttons format it
	await page.goto(road);
	await page.waitForLoadState('networkidle');
	await side.getByRole('checkbox', { name: 'Read about lists' }).click();
	await page.getByRole('dialog').getByRole('link', { name: 'Write about it' }).click();
	await page.waitForURL(/\/journal\/new/);
	await page.waitForLoadState('networkidle');
	await way(page, ASK);
	await box.fill('It began with a shopping list.');
	await page.getByRole('button', { name: 'Back' }).click();
	await way(page, EMPTY);
	const free = page.getByRole('textbox', { name: 'Your page' });
	await free.getByText('It began with a shopping list.').waitFor();
	check('answers go along to the free page', true);
	await page.getByRole('button', { name: 'Back' }).click();
	await way(page, ASK);
	check('and are still answers', (await box.inputValue()).startsWith('It began'));
	await page.getByRole('button', { name: 'Back' }).click();
	await way(page, EMPTY);
	const tools = page.getByRole('toolbar', { name: 'Formatting' });
	/** @param {string} name */
	const tool = (name) => tools.getByRole('button', { name, exact: true }).click();
	await free.click();
	await page.keyboard.press('Control+End');
	await page.keyboard.press('Enter');
	await tool('Heading');
	await page.keyboard.type('What a list is');
	await page.keyboard.press('Enter');
	await page.keyboard.type('Things in order, that you can ');
	await tool('Bold');
	await page.keyboard.type('change');
	check(
		'a button shows what is on',
		(await tools.getByRole('button', { name: 'Bold' }).getAttribute('aria-pressed')) === 'true'
	);
	await tool('Bold');
	await page.keyboard.type(' whenever something new comes along.');
	await page.keyboard.press('Enter');
	await tool('List');
	await page.keyboard.type('milk');
	await page.keyboard.press('Enter');
	await page.keyboard.type('bread');
	await page.keyboard.press('Enter');
	await page.keyboard.press('Enter');
	await page
		.locator('form[aria-label="Your page"] input[type=file]')
		.setInputFiles({ name: 'list.png', mimeType: 'image/png', buffer: shot });
	await free.getByRole('img', { name: 'list.png' }).waitFor();
	check(
		'once changed there is no way to lose it',
		!(await page.getByRole('button', { name: 'Back' }).count())
	);
	await page.getByRole('textbox', { name: 'Title' }).fill('Milk, bread, Python');
	await page.waitForTimeout(300);
	await page.screenshot({ path: `${out}/free.png`, fullPage: true });
	await page.reload();
	await page.waitForLoadState('networkidle');
	check('a reload keeps the free page', await free.getByText('What a list is').isVisible());
	await page.getByRole('button', { name: 'Save the page' }).click();
	await page.waitForURL(/\/journal\/[0-9a-f-]{36}$/);
	await page.waitForLoadState('networkidle');
	const freeUrl = page.url();
	check(
		'it reads as it was written',
		(await sheet.locator('h3', { hasText: 'What a list is' }).isVisible()) &&
			(await sheet.locator('strong', { hasText: 'change' }).isVisible()) &&
			(await sheet.locator('li').count()) === 2 &&
			(await sheet.getByRole('img').count()) === 1
	);
	check('with the same points', await page.getByText('10 points', { exact: true }).isVisible());
	await page
		.getByRole('img', { name: /Your page as a picture/ })
		.evaluate((/** @type {HTMLImageElement} */ i) => i.decode());
	await page.waitForTimeout(500);
	await page.screenshot({ path: `${out}/free-page.png`, fullPage: true });
	await page.goto(`${freeUrl}/edit`);
	await page.waitForLoadState('networkidle');
	check('and is changed the same way', await free.getByText('What a list is').isVisible());
	// and questions can still add to it
	const asking = page.getByRole('radio', { name: 'Answer questions' });
	const freely = page.getByRole('radio', { name: 'Write freely' });
	const goes = page.getByText('Goes below what you’ve written');
	check('editing has both ways', (await freely.isChecked()) && !(await asking.isChecked()));
	await asking.check({ force: true });
	await goes.waitFor();
	await page.locator('#answer').fill('Added by a question.');
	await page.screenshot({ path: `${out}/edit-questions.png` });
	await page.getByRole('button', { name: 'Save changes' }).click();
	await page.waitForURL(freeUrl);
	await page.waitForLoadState('networkidle');
	const whole = await page.locator('[data-journal-sheet]').innerText();
	check(
		'an answer goes below what was written',
		whole.includes('What a list is') &&
			whole.indexOf('Added by a question.') > whole.indexOf('What a list is')
	);

	// one written with questions is changed where it's read, and loses nothing
	await page.goto(url);
	await page.waitForLoadState('networkidle');
	const at = async () => {
		const card = page.locator('[data-journal-sheet], form[aria-label="Your page"] > div');
		const b = await card.first().boundingBox();
		return `${Math.round(b?.x ?? 0)} ${Math.round(b?.y ?? 0)} ${Math.round(b?.width ?? 0)}`;
	};
	const read = await at();
	await page.getByRole('link', { name: 'Edit' }).click();
	await page.waitForURL(/\/edit$/);
	await free.getByText('How it went').waitFor();
	const edit = await at();
	check(`editing stays where it was read (${read} / ${edit})`, read === edit);
	check(
		'under its own title',
		(await page.getByRole('textbox', { name: 'Title' }).inputValue()) === 'The day it said hello'
	);
	await page.waitForTimeout(400);
	await page.screenshot({ path: `${out}/edit.png` });
	await asking.check({ force: true });
	const given = await page.locator('#answer').inputValue();
	check('its answers are still under their questions', given.length > 5 && !(await goes.count()));
	await page.screenshot({ path: `${out}/edit-answers.png` });
	await freely.check({ force: true });
	check('and back it is the same text', await free.getByText('How it went').isVisible());
	await free.getByText('Start before you feel ready').click();
	await page.keyboard.press('End');
	await page.keyboard.press('Enter');
	await page.keyboard.type('And a line more.');
	await page.getByRole('button', { name: 'Save changes' }).click();
	await page.waitForURL(url);
	await page.waitForLoadState('networkidle');
	check(
		'all of it is still there, with its points',
		(await sheet.getByText('And a line more.').isVisible()) &&
			(await sheet.getByText('How it went').isVisible()) &&
			(await sheet.getByRole('img').count()) === 1 &&
			(await page.getByText('10 points', { exact: true }).isVisible())
	);

	await page.screenshot({ path: `${out}/edited.png`, fullPage: true });

	// opened again and finished again: the same page, and no second one
	await page.goto(road);
	await page.waitForLoadState('networkidle');
	await page
		.getByRole('button', { name: /Install Python/ })
		.first()
		.click();
	await side.getByRole('checkbox', { name: 'Install Python' }).click();
	await side.getByRole('link', { name: 'Read your page' }).waitFor();
	check('a stop opened again keeps its page', (await page.request.get(url)).ok());
	await side.getByRole('checkbox', { name: 'Install Python', checked: false }).click();
	await page.getByRole('dialog').getByText('still in your journal').waitFor();
	await page.waitForTimeout(1200);
	await page.screenshot({ path: `${out}/again.png` });
	await page.getByRole('dialog').getByRole('link', { name: 'Add to it' }).click();
	await page.waitForURL(`${url}/edit`);
	check('reached again it offers to add to it', true);

	await page.goto(`${B}/journal`);
	await page.waitForLoadState('networkidle');
	check('the journal lists them, by road', await page.getByText('3 pages').isVisible());
	await page.screenshot({ path: `${out}/journal.png` });
	await page.setViewportSize({ width: 390, height: 844 });
	for (const [name, u] of Object.entries({
		page: url,
		edit: `${url}/edit`,
		free: `${freeUrl}/edit`,
		list: `${B}/journal`
	})) {
		await page.goto(u);
		await page.waitForLoadState('networkidle');
		await page.waitForTimeout(400);
		check(
			`phone, ${name}: nothing sticks out`,
			await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
		);
		await page.screenshot({ path: `${out}/phone-${name}.png` });
	}
	await page.setViewportSize({ width: 1360, height: 900 });
	await page.goto(url);
	await page.waitForLoadState('networkidle');
	await page.getByRole('button', { name: 'More for The day it said hello' }).click();
	await page.getByRole('menuitem', { name: 'Delete' }).click();
	await page
		.getByRole('alertdialog')
		.or(page.getByRole('dialog'))
		.getByRole('button', { name: 'Delete', exact: true })
		.click();
	await page.waitForURL(`${B}/journal`);
	check('a deleted page is gone', (await page.request.get(url)).status() === 404);
	await page.locator('body').click({ position: { x: 700, y: 880 } });
	await page.keyboard.press('/');
	await page
		.getByPlaceholder(/Search/)
		.first()
		.waitFor();
	check('/ opens the search, and stays here', page.url() === `${B}/journal`);
} catch (e) {
	for (const [i, p] of browser
		.contexts()
		.flatMap((c) => c.pages())
		.entries())
		await p.screenshot({ path: `${out}/failed-${i}.png` });
	results.push(`FAIL  ${/** @type {Error} */ (e).message.split('\n').slice(0, 6).join(' ')}`);
}
await browser.close();
console.log(results.join('\n'));
if (errors.length) console.log(`\nErrors in the page:\n${errors.join('\n')}`);
process.exit(results.some((r) => r.startsWith('FAIL')) || errors.length ? 1 : 0);
