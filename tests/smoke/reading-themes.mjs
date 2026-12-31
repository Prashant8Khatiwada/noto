// The next step of a project with a road, and reading in a theme: from the reader to its
// settings and back to the same line.
//   pnpm exec node tests/smoke/reading-themes.mjs [screenshot-dir]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const B = process.env.BASE ?? 'http://localhost:5173';
const out = process.argv[2] ?? 'test-results/reading-themes';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
let failed = false;
/** @param {string} name @param {boolean} cond */
const check = (name, cond) => {
	console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
	failed ||= !cond;
};
const ctx = await browser.newContext({
	viewport: { width: 1280, height: 860 },
	colorScheme: 'dark'
});
const page = await ctx.newPage();
page.setDefaultTimeout(15_000);
page.on('pageerror', (e) => check(`no errors: ${e.message}`, false));
/** @param {string} name */
const shot = async (name) => {
	await page.waitForTimeout(350);
	await page.screenshot({ path: `${out}/${name}.png` });
};
const ready = () => page.waitForLoadState('networkidle');

const prose =
	'Lists might contain items of **different types**, but usually the items all have *the same type*, and they can be indexed and sliced like any other sequence. ';
/** @param {number} n */
const part = (n) =>
	`## Part ${n}\n\n${prose.repeat(4)}\n\n### Worth knowing in ${n}\n\n- **Slicing** gives a *new* list\n- so does \`copy()\`\n\n> Read a little, try a little.\n\n\`\`\`python\nsquares = [1, 4, 9]  # three\nprint("last", squares[-1])\n\`\`\`\n\n| Name | Means |\n| --- | --- |\n| a | b |`;
const text = `# An introduction to lists\n\n${prose}\n\n${[1, 2, 3, 4, 5, 6, 7, 8].map(part).join('\n\n')}`;

/** The first part in sight of the reader. */
const line = () =>
	page.evaluate(() => {
		const doc = document.querySelector('[data-reader] .doc');
		const top = doc?.closest('[data-reading]')?.getBoundingClientRect().top ?? 0;
		return [...(doc?.children ?? [])].findIndex((c) => c.getBoundingClientRect().bottom > top + 1);
	});
/** @param {import('playwright').Locator} at @param {string} what */
const styleOf = (at, what) =>
	at.evaluate((el, what) => getComputedStyle(el).getPropertyValue(what), what);

try {
	await page.goto(`${B}/register`);
	await page.fill('input[name=name]', 'Reader');
	await page.fill('input[name=email]', `reading-themes-${Date.now()}@example.com`);
	await page.fill('input[name=password]', 'password123');
	await page.click('button:has-text("Create account")');
	await page.waitForURL('**/today');
	await page.locator('[data-guided-tour]').waitFor();
	await page.keyboard.press('Escape');

	// ---- the next step
	/** @param {number} level @param {string} title @param {string} [note] @param {object} [more] */
	const row = (level, title, note = '', more = {}) => ({ level, title, note, ...more });
	const lines = [
		row(0, 'Python backend', '', { label: 'Month 1' }),
		row(1, 'Lists', text),
		row(1, 'Async'),
		row(0, 'Deploy it')
	];
	const saved = await page.request.post(`${B}/roadmap/new?/save`, {
		headers: { origin: B, 'x-sveltekit-action': 'true' },
		form: {
			data: JSON.stringify({
				title: 'AI Engineering',
				description: '',
				threadId: '',
				version: '',
				lines,
				seen: []
			})
		}
	});
	check('a road is drawn', saved.ok());
	await page.goto(`${B}/projects/ai-engineering`);
	await ready();
	const step = page.getByRole('button', { name: /^Done: / });
	check(
		'the next step is a small one, not the whole stop',
		(await step.getAttribute('aria-label')) === 'Done: Lists'
	);
	await shot('next-step');
	await step.click();
	await page.getByRole('button', { name: 'Done: Async' }).waitFor();
	await page.getByRole('button', { name: 'Undo' }).click();
	await page.getByRole('button', { name: 'Done: Lists' }).waitFor();
	check('a tick leads to the one after it, and can be undone', true);
	await page.getByRole('button', { name: 'Do something else first' }).click();
	await page.getByRole('textbox', { name: 'Next step' }).fill('Buy a book');
	await page.keyboard.press('Enter');
	await page.getByRole('button', { name: 'Done: Buy a book' }).waitFor();
	await page.getByRole('button', { name: 'Change the next step' }).click();
	await page.getByRole('button', { name: 'Follow the road instead' }).click();
	await page.getByRole('button', { name: 'Done: Lists' }).waitFor();
	check('one of your own goes first, and gives way again', true);

	// ---- reading
	await page.goto(`${B}/projects/ai-engineering?view=roadmap`);
	await ready();
	const reader = page.locator('[data-reader]');
	await page
		.getByRole('button', { name: /Read all of it/ })
		.first()
		.click();
	await reader.waitFor();
	await shot('app');
	const top = () => reader.locator('[data-reading]').evaluate((el) => el.scrollTop);
	/** @param {string} key @param {number} times */
	const press = async (key, times) => {
		for (let i = 0; i < times; i++) await page.keyboard.press(key);
		await page.waitForTimeout(400);
		return top();
	};
	const down = await press('ArrowDown', 5);
	check('the arrow down scrolls from the start', down > 60);
	check('and the arrow up goes back', (await press('ArrowUp', 5)) < down);
	await reader.getByRole('button', { name: 'How it looks' }).focus();
	const beside = await top();
	check('also after a button beside it was used', (await press('ArrowDown', 3)) > beside);
	await press('Home', 1);
	const fills = () =>
		reader.evaluate((el) => {
			const b = el.getBoundingClientRect();
			return b.x === 0 && b.y === 0 && b.width === innerWidth && b.height === innerHeight;
		});
	await reader.getByRole('button', { name: 'Full screen' }).click();
	await page.waitForTimeout(500);
	check('full screen fills all of it', await fills());
	check(
		'and is the browser’s own',
		await page.evaluate(() => document.fullscreenElement === document.documentElement)
	);
	await shot('fullscreen');
	await reader.getByRole('button', { name: 'How it looks' }).click();
	check('its menus work there', await page.locator('[data-reading-look]').isVisible());
	await page.keyboard.press('Escape');
	await page.locator('[data-reading-look]').waitFor({ state: 'detached' });
	if (await fills()) await page.keyboard.press('Escape');
	await page.waitForTimeout(500);
	check('Esc leaves full screen, not the reader', !(await fills()) && (await reader.isVisible()));
	await page.keyboard.press('f');
	await page.waitForTimeout(400);
	check('F does the same', await fills());
	await page.keyboard.press('f');
	await page.waitForTimeout(400);
	await reader.getByRole('button', { name: 'How it looks' }).click();
	const panel = page.locator('[data-reading-look]');
	await panel.waitFor();
	for (const name of ['Paper', 'Sage', 'Lavender', 'Dusk', 'Calm', 'Quiet', 'Forest', 'Midnight']) {
		await panel.getByText(name, { exact: true }).click();
		await page.keyboard.press('Escape');
		await panel.waitFor({ state: 'detached' });
		await shot(name.toLowerCase());
		await reader.getByRole('button', { name: 'How it looks' }).click();
		await panel.waitFor();
	}
	await shot('panel');
	await panel.getByText('Paper', { exact: true }).click();
	const heading = reader.locator('.doc h4').first();
	const colours = await Promise.all([
		styleOf(heading, 'color'),
		styleOf(reader.locator('.doc p strong').first(), 'color'),
		styleOf(reader.locator('.doc p em').first(), 'color'),
		styleOf(reader.locator('.doc p').first(), 'color')
	]);
	check('headings, bold, italics and words have colours of their own', new Set(colours).size === 4);
	check(
		'the app around it stays as it was',
		(await styleOf(page.locator('body'), 'background-color')) !==
			(await styleOf(reader, 'background-color'))
	);

	// the contents hold still while the text goes by; only the mark moves
	await page.keyboard.press('Escape');
	const nav = reader.getByRole('navigation', { name: 'Contents' });
	const moved = await reader.evaluate(async (el) => {
		const pane = /** @type {HTMLElement} */ (el.querySelector('[data-reading]'));
		const list = /** @type {HTMLElement} */ (el.querySelector('nav ul'));
		const places = () =>
			[...list.querySelectorAll('[data-at]')]
				.map((b) => `${b.textContent?.trim()}${/** @type {HTMLElement} */ (b).offsetHeight}`)
				.join('|');
		const before = places();
		const marks = new Set();
		let same = true;
		for (let i = 0; i <= 40; i++) {
			pane.scrollTop = (pane.scrollHeight * i) / 40;
			await new Promise((r) => setTimeout(r, 25));
			same &&= places() === before;
			marks.add(list.querySelector('[aria-current]')?.textContent?.trim());
		}
		return { same, marks: marks.size };
	});
	check('scrolling does not change the contents', moved.same);
	check('the mark goes along with it', moved.marks >= 8);
	const all = await nav.locator('[data-at]').count();
	await nav.getByRole('button', { name: 'What’s under Part 2' }).click();
	check('what is under a heading opens by hand', (await nav.locator('[data-at]').count()) > all);
	await shot('contents');
	await reader.getByRole('button', { name: 'How it looks' }).click();
	const article = reader.locator('article');
	const narrow = (await article.boundingBox())?.width ?? 0;
	await panel.getByRole('switch', { name: 'Full width' }).click();
	await page.keyboard.press('Escape');
	await page.waitForTimeout(300);
	const wide = await article.boundingBox();
	const pane = await reader.locator('[data-reading]').boundingBox();
	check(
		'full width fills the page',
		!!wide && !!pane && wide.width > narrow && wide.width > pane.width - 100
	);
	await shot('full');
	await reader.getByRole('button', { name: 'How it looks' }).click();
	await panel.getByRole('switch', { name: 'Full width' }).click();

	// the line stays when the size changes, and after the settings
	await page.keyboard.press('Escape');
	await reader
		.locator('[data-reading]')
		.evaluate((el) => el.scrollTo({ top: el.scrollHeight * 0.55, behavior: 'instant' }));
	const was = await line();
	const entry = nav.locator('[data-at]').first();
	const small = parseFloat(await styleOf(entry, 'font-size'));
	await reader.getByRole('button', { name: 'How it looks' }).click();
	await panel.getByRole('button', { name: 'Larger text' }).click();
	await panel.getByRole('button', { name: 'Larger text' }).click();
	await page.waitForTimeout(200);
	check('the contents grow with it', parseFloat(await styleOf(entry, 'font-size')) > small + 1);
	check('larger text keeps the line', was > 5 && (await line()) === was);
	await panel.getByRole('button', { name: 'More reading settings' }).click();
	await page.waitForURL('**/settings?section=reading');
	await reader.waitFor({ state: 'detached' });
	await ready();
	await page.locator('main').getByText('Dusk', { exact: true }).click();
	const sample = page.locator('[data-reading-sample]');
	check(
		'the sample shows it at once',
		(await styleOf(sample, 'background-color')) === 'rgb(42, 37, 33)'
	);
	await shot('settings');
	await page.locator('[data-resume]').click();
	await reader.waitFor();
	await page.waitForTimeout(400);
	check('back in the same text', page.url().endsWith('?view=roadmap'));
	check('at the same line', (await line()) === was);
	check('in the new theme', (await styleOf(reader, 'background-color')) === 'rgb(42, 37, 33)');
	await shot('back');
	// the browser's own Back does it too
	await reader.getByRole('button', { name: 'How it looks' }).click();
	await panel.getByRole('button', { name: 'More reading settings' }).click();
	await page.waitForURL('**/settings?section=reading');
	await page.goBack();
	await reader.waitFor();
	await page.waitForTimeout(300);
	check('the browser’s Back leads there as well', (await line()) === was);
	await reader.getByRole('button', { name: 'Close' }).click();
	await reader.waitFor({ state: 'detached' });

	// kept, and nothing to go back to once one went elsewhere
	await page.goto(`${B}/settings`);
	await ready();
	check('the settings say which', await page.getByText('Dusk', { exact: true }).isVisible());
	await page.getByRole('link', { name: 'Reading' }).click();
	await page.waitForURL('**/settings?section=reading');
	check(
		'no way back when one came from nowhere',
		(await page.locator('[data-resume]').count()) === 0
	);

	// a phone
	await page.setViewportSize({ width: 390, height: 800 });
	await shot('phone-settings');
	const fits = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
	check('phone, settings: nothing sticks out', await fits());
	await page.goto(`${B}/projects/ai-engineering?view=roadmap`);
	await ready();
	await page
		.getByRole('button', { name: /Read all of it/ })
		.first()
		.click();
	await reader.waitFor();
	await shot('phone-reader');
	await reader.getByRole('button', { name: 'How it looks' }).click();
	await panel.waitFor();
	await shot('phone-panel');
	const box = await panel.boundingBox();
	check('phone, panel: on the screen', !!box && box.x >= 0 && box.x + box.width <= 390);
} catch (e) {
	await page.screenshot({ path: `${out}/failed.png` });
	check(String(e).split('\n').slice(0, 3).join(' '), false);
}
await browser.close();
process.exit(failed ? 1 : 0);
