// Notes attached to the steps of a road: from the step, from the note, and under Reading.
//   pnpm exec node tests/smoke/step-notes.mjs [screenshot-dir]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const B = process.env.BASE ?? 'http://localhost:5173';
const out = process.argv[2] ?? 'test-results/step-notes';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
let failed = false;
/** @param {string} name @param {boolean} cond */
const check = (name, cond) => {
	console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
	failed ||= !cond;
};
/** @param {string} who */
const signUp = async (who) => {
	const ctx = await browser.newContext({
		viewport: { width: 1360, height: 900 },
		colorScheme: 'dark'
	});
	const page = await ctx.newPage();
	page.setDefaultTimeout(12_000);
	page.on('pageerror', (e) => check(`no errors: ${e.message}`, false));
	await page.goto(`${B}/register`);
	await page.fill('input[name=name]', 'Reader');
	await page.fill('input[name=email]', `step-notes-${who}-${Date.now()}@example.com`);
	await page.fill('input[name=password]', 'password123');
	await page.click('button:has-text("Create account")');
	await page.waitForURL('**/today');
	await page.locator('[data-guided-tour]').waitFor();
	await page.keyboard.press('Escape');
	return page;
};
const headers = { origin: B, 'x-sveltekit-action': 'true' };
const prose =
	'Lists might contain items of different types, but usually the items all have the same type. ';
/** @param {number} parts */
const doc = (parts) =>
	`# Python reading list\n\n${Array.from({ length: parts }, (_, i) => `## Part ${i + 1}\n\n${prose.repeat(5)}`).join('\n\n')}\n\nThe very last line.`;

/**
 * @param {import('playwright').Page} p @param {string} q
 * @returns {Promise<{notes: {id: string, title: string, steps: {id: string}[]}[]}>}
 */
const listed = async (p, q) => {
	/** @type {unknown} */
	const got = await (await p.request.get(`${B}/reading${q}`)).json();
	return /** @type {any} */ (got);
};

const [page, other] = await Promise.all([signUp('me'), signUp('other')]);
/** @param {string} name */
const shot = async (name) => {
	await page.waitForTimeout(400);
	await page.screenshot({ path: `${out}/${name}.png` });
};
try {
	/** @param {number} level @param {string} title */
	const row = (level, title) => ({ level, title, note: '' });
	await page.request.post(`${B}/roadmap/new?/save`, {
		headers,
		form: {
			data: JSON.stringify({
				title: 'AI Engineering',
				description: '',
				threadId: '',
				version: '',
				lines: [row(0, 'Python'), row(1, 'Lists'), row(1, 'Async'), row(0, 'Deploy it')],
				seen: []
			})
		}
	});
	// one long note, pasted some day; and one too long for a sticky note
	/** @param {string} text */
	const paste = (text) =>
		page.request.post(`${B}/items?/capture`, { headers, form: { text, whole: '1' } });
	await paste(doc(12));
	await page.request.post(`${B}/items?/sticky`, {
		headers,
		form: { id: '', color: 'blue', text: doc(90).replace('Python reading list', 'A whole book') }
	});

	await page.goto(`${B}/projects/ai-engineering?view=roadmap`);
	await page.waitForLoadState('networkidle');
	const side = page.getByRole('complementary', { name: 'This stop' });
	const dialog = page.getByRole('dialog');
	const reader = page.locator('[data-reader]');
	await side.getByText('Lists').hover();
	await side.getByRole('button', { name: 'Attach a note to Lists' }).click();
	const pick = dialog.getByRole('option', { name: /Python reading list/ });
	await pick.waitFor();
	await shot('pick-note');
	await dialog.getByPlaceholder('Find one of your notes').fill('very last line');
	await page.waitForTimeout(500);
	check('notes are found by any of their words', (await dialog.getByRole('option').count()) === 2);
	await pick.click();
	const onLists = side.getByRole('list', { name: 'To read for Lists' });
	await onLists.getByText('Python reading list').waitFor();
	check('a note is on its step', true);
	await shot('on-the-step');
	await onLists.getByRole('button', { name: /^Python reading list/ }).click();
	await reader.getByText('The very last line.').waitFor();
	check('and opens whole, in the reader', true);
	await page.keyboard.press('Escape');
	await reader.waitFor({ state: 'detached' });

	// a new one, written from the stop itself
	await side.getByRole('button', { name: 'Attach a note to read' }).click();
	await dialog.getByRole('button', { name: 'Write or paste a new one' }).click();
	await dialog.getByRole('textbox', { name: 'Title' }).fill('Why Python');
	await dialog.getByRole('textbox', { name: 'Text' }).click();
	await page.keyboard.type('Most of the libraries are there.');
	await dialog.getByRole('button', { name: 'Save note' }).click();
	const onStop = side.getByRole('list', { name: 'To read for Python' });
	await onStop.getByText('Why Python').waitFor();
	check('one can be written right there', true);

	// from the note
	await page.getByRole('button', { name: 'Sticky notes' }).click();
	const board = page.getByRole('complementary', { name: 'Sticky notes' });
	await board.getByRole('tab', { name: /Reading/ }).click();
	await board.getByText('A whole book').waitFor();
	check(
		'what is long or attached is under Reading',
		(await board.getByRole('listitem').count()) === 3
	);
	check('with the step it is for', await board.getByText('AI Engineering › Lists').isVisible());
	await shot('reading');
	await board.getByRole('button', { name: 'Attach A whole book to a step' }).click();
	await dialog.getByPlaceholder('Find a stop or a step').fill('python async');
	await page.waitForTimeout(200);
	await shot('pick-step');
	await dialog.getByRole('option', { name: /Async/ }).click();
	await board.getByText('AI Engineering › Async').waitFor();
	check('a note is put on a step from here too', true);
	await board.getByRole('button', { name: 'A whole book', exact: true }).click();
	await reader.getByText('The very last line.').waitFor();
	check('a very long one opens whole', true);
	await page.keyboard.press('Escape');
	await reader.waitFor({ state: 'detached' });

	// a long one that hangs on the board shows how it begins
	await page.request.post(`${B}/items?/sticky`, {
		headers,
		form: { id: '', color: 'green', text: doc(9).replace('# Python reading list\n\n', '') }
	});
	await page.reload();
	await page.waitForLoadState('networkidle');
	const long = board.getByRole('button', { name: /Read all of it/ });
	await long.waitFor();
	check(
		'on the board it stays small',
		((await board.locator('article[data-paper=green]').boundingBox())?.height ?? 999) < 420
	);
	await shot('board');
	await long.click();
	await reader.getByText('The very last line.').waitFor();
	check('and opens from there', true);
	await page.keyboard.press('Escape');
	await reader.waitFor({ state: 'detached' });
	await board.getByRole('button', { name: 'Close sticky notes' }).click();

	// off again: the note stays
	await onLists.hover();
	await onLists.getByRole('button', { name: /Take Python reading list off/ }).click();
	await onLists.waitFor({ state: 'detached' });
	const { notes } = await listed(page, '');
	const list = notes.find((n) => n.title === 'Python reading list');
	check('taken off, the note is still there', !!list && !list.steps.length);

	// editing the road keeps what's attached
	const road = await page.getByRole('link', { name: 'Edit' }).first().getAttribute('href');
	await page.goto(`${B}${road}`);
	await page.waitForLoadState('networkidle');
	await page.locator('textarea[data-stop]').last().fill('Deploy it well');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await page.waitForURL(/roadmap(\/[0-9a-f-]{36}$|$|\?)|view=roadmap/);
	await page.goto(`${B}/projects/ai-engineering?view=roadmap`);
	check('changing the road loses nothing', await onStop.getByText('Why Python').isVisible());

	// finished with the text, the step can be too; with the last one, there's something to tell
	await page.waitForLoadState('networkidle');
	const ask = page.locator('[data-finish]');
	const { notes: now } = await listed(page, '');
	const book = now.find((n) => n.title === 'A whole book');
	check('the book is still on its step', !!book?.steps.length);
	await side.getByRole('checkbox', { name: /Lists/ }).click();
	await page.waitForTimeout(500);
	await side.getByRole('button', { name: /^A whole book/ }).click();
	await reader.getByText('The very last line.').waitFor();
	await reader.locator('[data-end]').getByRole('button', { name: 'Done' }).click();
	await ask.getByText('Is this done with it?').waitFor();
	await ask.getByRole('checkbox', { name: /Async/ }).click();
	await shot('finish-step');
	await ask.getByRole('button', { name: 'Yes, finished' }).click();
	const write = ask.getByRole('link', { name: 'Write what you learned' });
	await write.waitFor();
	check('ticked with the text, the stop is done', true);
	await shot('finish-stop');
	await write.click();
	await page.waitForURL(/journal\/new\?stop=/);
	await reader.waitFor({ state: 'detached' });
	check('and can be written about', true);

	// only one's own
	const id = notes[0].id;
	const theirs = await other.request.get(`${B}/reading/${id}`);
	check('nobody else can read it', theirs.status() === 404);
	const node = notes.flatMap((n) => n.steps)[0].id;
	const forced = await other.request.post(`${B}/items?/attach`, {
		headers,
		form: { id, node, on: '1' }
	});
	check('nor put it anywhere', (await forced.text()).includes('gone'));
	check('nor see it in a list', !(await listed(other, '?all=1')).notes.length);

	await page.setViewportSize({ width: 390, height: 844 });
	await page.reload();
	await page.waitForLoadState('networkidle');
	check(
		'fits a phone',
		await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
	);
	await shot('phone');
	await page.getByRole('button', { name: 'Sticky notes' }).click();
	await board.getByRole('tab', { name: /Reading/ }).click();
	await board.getByText('A whole book').waitFor();
	await shot('phone-reading');
} catch (e) {
	await shot('failed');
	check(/** @type {Error} */ (e).message.split('\n').slice(0, 5).join(' '), false);
}
await browser.close();
process.exit(failed ? 1 : 0);
