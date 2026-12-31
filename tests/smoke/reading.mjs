// Pasted documentation, other sites' pages in the reader, and the guided tour, in a real
// browser. Needs the internet for one page of docs.python.org.
//   pnpm exec node tests/smoke/reading.mjs [screenshot-dir]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { createServer } from 'node:http';

const B = process.env.BASE ?? 'http://localhost:5173';
const out = process.argv[2] ?? 'test-results/reading';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
/** @type {string[]} */
const results = [];
/** @type {string[]} */
const errors = [];
/** @param {string} name @param {boolean} cond */
const check = (name, cond) => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
/** @param {string} who @param {import('playwright').BrowserContextOptions} options */
const signUp = async (who, options = {}) => {
	const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, ...options });
	const page = await ctx.newPage();
	page.setDefaultTimeout(15_000);
	page.on('pageerror', (e) => errors.push(`${who}: ${e.message}`));
	await page.goto(`${B}/register`);
	await page.fill('input[name=name]', 'Reader');
	await page.fill('input[name=email]', `reading-${who}-${Date.now()}@example.com`);
	await page.fill('input[name=password]', 'password123');
	await page.click('button:has-text("Create account")');
	await page.waitForURL('**/today');
	return page;
};
/** Pastes as the browser does: what was copied from a page has both kinds of text.
 * @param {import('playwright').Locator} locator @param {string} html @param {string} plain */
const paste = (locator, html, plain) =>
	locator.evaluate(
		(el, [html, plain]) => {
			const data = new DataTransfer();
			if (html) data.setData('text/html', html);
			data.setData('text/plain', plain);
			el.focus();
			el.dispatchEvent(
				new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })
			);
		},
		[html, plain]
	);
const prose =
	'Lists might contain items of different types, but usually the items all have the same type, and they can be indexed and sliced like any other built-in sequence. ';
/** @param {number} n */
const part = (n) =>
	`<h2>3.${n}. Part ${n}</h2><p>${prose.repeat(3)}</p><div class="highlight-python3"><pre>squares = [1, 4, 9]\nprint(squares)</pre></div><ul><li>one</li><li>two</li></ul><table><tr><th>Name</th><th>Means</th></tr><tr><td>a</td><td>b</td></tr></table>`;
const docs = `<h1>An informal introduction</h1><p>${prose}</p>${[1, 2, 3, 4, 5, 6].map(part).join('')}`;
const plain = 'An informal introduction\n' + prose.repeat(20);

/** @param {import('playwright').Page} page @param {string} who @param {string} [shots] */
async function walk(page, who, shots) {
	const card = page.locator('[data-guided-tour]');
	const at = card.locator('[data-tour-step]');
	for (;;) {
		await page.waitForFunction(() => {
			const c = document.querySelector('[data-guided-tour]');
			return c && !c.classList.contains('opacity-0');
		});
		await page.waitForTimeout(450);
		const [i, total] = (await at.innerText()).split(' of ').map(Number);
		const b = await card.boundingBox();
		const size = page.viewportSize();
		check(
			`${who} ${i}: on the screen, and points at something`,
			!!b &&
				!!size &&
				b.x >= 0 &&
				b.y >= 0 &&
				b.x + b.width <= size.width &&
				b.y + b.height <= size.height &&
				(await page.locator('.tour-light').count()) === 1
		);
		if (shots) await page.screenshot({ path: `${out}/${shots}-${who}-${i}.png` });
		if (i === total) return;
		await page.keyboard.press(i % 2 ? 'ArrowRight' : 'Enter');
		await page.waitForFunction(
			(n) => document.querySelector('[data-tour-step]')?.textContent?.startsWith(`${n} of`),
			i + 1
		);
	}
}

async function tour() {
	const page = await signUp('tour');
	const card = page.locator('[data-guided-tour]');
	const list = page.locator('[data-tours]');
	await card.waitFor();
	check('a new account is shown around', true);
	const box = page.locator('main input[name=text]').first();
	await page.waitForFunction(() =>
		/** @type {HTMLInputElement | null} */ (
			document.querySelector('main input[name=text]')
		)?.value.startsWith('Found a good')
	);
	await page.keyboard.type('x');
	await walk(page, 'start', 'tour');
	await card.getByRole('button', { name: 'More tours' }).click();
	await list.waitFor();
	check('the one seen is ticked', (await list.getByLabel('Seen').count()) === 1);
	await page.waitForTimeout(400);
	await page.screenshot({ path: `${out}/tours.png` });
	const ids = await list
		.locator('[data-tour-id]')
		.evaluateAll((all) => all.map((b) => b.getAttribute('data-tour-id') ?? ''));
	for (const id of ids.slice(1)) {
		await list.locator(`[data-tour-id="${id}"]`).click();
		await walk(page, id, 'tour');
		await card.getByRole('button', { name: 'More tours' }).click();
		await list.waitFor();
	}
	check('all of them ticked', (await list.getByLabel('Seen').count()) === ids.length);
	await page.keyboard.press('Escape');
	await list.waitFor({ state: 'detached' });
	await page.goto(`${B}/today`);
	await page.waitForLoadState('networkidle');
	check('nothing they wrote stays', (await box.inputValue()) === '');
	check('it starts by itself only once', (await card.count()) === 0);
	await page.goto(`${B}/tour`);
	await list.waitFor();
	check('/tour in the address lists them', new URL(page.url()).search === '');
	await page.goto(`${B}/today?tour=notes`);
	await card.waitFor();
	check('one can be opened by its address', true);
	await page.keyboard.press('Escape');
	await card.waitFor({ state: 'detached' });
	const writing = page.getByRole('main').getByRole('textbox', { name: /^Capture/ });
	await writing.click();
	await page.keyboard.type('/tour');
	await page.keyboard.press('Enter');
	await list.waitFor();
	check('/tour in the writing box lists them', true);
	await page.keyboard.press('Escape');
	await list.waitFor({ state: 'detached' });
	await page.keyboard.press('Meta+k');
	await page.keyboard.type('/tour');
	await page.getByRole('option', { name: /Show me around/ }).click();
	await list.waitFor();
	check('/tour in the search lists them', true);
	await page.context().close();
}

async function phone() {
	const page = await signUp('phone', { viewport: { width: 390, height: 800 } });
	const card = page.locator('[data-guided-tour]');
	await card.waitFor();
	await walk(page, 'start', 'phone');
	await card.getByRole('button', { name: 'More tours' }).click();
	const list = page.locator('[data-tours]');
	await list.waitFor();
	await page.waitForTimeout(400);
	await page.screenshot({ path: `${out}/phone-tours.png` });
	await list.locator('[data-tour-id="draw"]').click();
	await walk(page, 'draw', 'phone');
	check(
		'on a phone it stays on the screen',
		await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
	);
	await page.context().close();
}

async function reading() {
	const page = await signUp('docs');
	await page.locator('[data-guided-tour]').waitFor();
	await page.keyboard.press('Escape');
	const reader = page.locator('[data-reader]');

	// on Today
	await paste(page.getByRole('main').getByRole('textbox', { name: /^Capture/ }), docs, plain);
	await page.waitForTimeout(400);
	await page.screenshot({ path: `${out}/paste-today.png` });
	await page.keyboard.press('Enter');
	await page.locator('main [data-long-text]').waitFor();
	const notes = await page.getByRole('button', { name: 'Sticky notes' }).innerText();
	check('it stays on its day, and is no sticky note', !/\d/.test(notes));
	// a chat, and a long text without any marks: the same, nothing is asked
	const box = page.getByRole('main').getByRole('textbox', { name: /^Capture/ });
	const chat = `You said:\nhelp me learn\n\nChatGPT said:\n${'[] Start small.\n\n'.repeat(40)}`;
	for (const [i, text] of [chat, `${prose.repeat(4)}\n\n`.repeat(6)].entries()) {
		await paste(box, '', text);
		await page.waitForTimeout(300);
		if (!i) await page.screenshot({ path: `${out}/paste-chat.png` });
		await page.keyboard.press('Enter');
		await page.waitForFunction(
			() =>
				/** @type {HTMLInputElement} */ (document.querySelector('main input[name=text]')).value ===
				''
		);
	}
	await page.reload();
	await page.waitForLoadState('networkidle');
	check('each is one note', await page.getByText('3 notes', { exact: true }).isVisible());
	await page.screenshot({ path: `${out}/today-after.png`, fullPage: true });
	check(
		'no to-dos came out of the chat',
		(await page.locator('main [aria-label="Not done"], main button[aria-label="Done"]').count()) ===
			0
	);
	await page.goto(`${B}/knowledge?q=informal`);
	const all = page.getByRole('button', { name: /Read all of it/ });
	await all.first().waitFor();
	// a click before the page is awake does nothing
	await page.waitForLoadState('networkidle');
	check('a pasted page is one note', (await all.count()) === 1);
	await page.screenshot({ path: `${out}/knowledge.png` });
	await all.click();
	await reader.waitFor();
	await page.waitForTimeout(400);
	check(
		'its title is at the top',
		await reader.getByRole('heading', { name: 'An informal introduction' }).first().isVisible()
	);
	check('contents beside it', (await reader.locator('nav button').count()) === 6);
	check(
		'code and tables are kept',
		(await reader.locator('[data-code]').count()) === 6 &&
			(await reader.locator('table').count()) === 6
	);
	await page.screenshot({ path: `${out}/reader-text.png` });
	await reader.locator('nav button').nth(3).click();
	await page.waitForTimeout(900);
	check(
		'the contents lead there',
		(await reader.locator('nav [aria-current]').innerText()).includes('Part 4')
	);
	await page.keyboard.press('Escape');
	await reader.waitFor({ state: 'detached' });

	// on a road: a page pasted where a stop is named goes on that stop
	await page.goto(`${B}/roadmap/new?start=learn`);
	await page.waitForLoadState('networkidle');
	const stops = page.locator('[data-stop]');
	const before = await stops.count();
	await stops.nth(0).fill('');
	await paste(stops.nth(0), docs, plain);
	await page.waitForTimeout(500);
	check('a pasted page does not flood the road', (await stops.count()) === before);
	check('it names the stop', (await stops.nth(0).inputValue()) === 'An informal introduction');
	await page.screenshot({ path: `${out}/editor.png` });
	const note = page.getByRole('textbox', { name: 'On this stop' });
	check('the page keeps its size', (await note.boundingBox()).height <= 860 * 0.6 + 2);
	await page.getByRole('button', { name: 'Link', exact: true }).click();
	const list = page.locator('[data-part]');
	/** @param {string} url @param {string} name */
	const add = async (url, name) => {
		await list.last().locator('[data-title]').fill(name);
		await list.last().locator('[data-url]').fill(url);
	};
	await add('https://docs.python.org/3/tutorial/introduction.html', 'Python tutorial');
	await page.getByRole('button', { name: 'Link', exact: true }).click();
	await add('https://github.com/python/cpython', 'Python on GitHub');
	await page.getByRole('textbox', { name: /name/i }).first().fill('Learn Python');
	await page.getByRole('button', { name: /^Save/ }).first().click();
	await page.waitForURL(/\/(roadmap|projects)\/(?!new)/);
	await page.waitForLoadState('networkidle');
	await page.screenshot({ path: `${out}/road.png` });
	check('the road shows only its beginning', (await page.locator('[data-long-text]').count()) >= 1);
	check(
		'a link says where it leads',
		await page.getByRole('link', { name: 'Visit docs.python.org' }).isVisible()
	);
	await page.getByRole('button', { name: 'Read here' }).first().click();
	await reader.waitFor();
	const frame = page.frameLocator('[data-reader] iframe');
	await frame.getByRole('heading', { level: 1 }).first().waitFor();
	await page.waitForTimeout(500);
	check('a page of another site opens here', page.url().startsWith(B));
	await page.screenshot({ path: `${out}/reader-site.png` });
	await reader.getByRole('button', { name: 'Close' }).click();
	await reader.waitFor({ state: 'detached' });
	// one that can't be framed is read as text
	await page.getByRole('link', { name: /Python on GitHub/ }).click();
	await reader.getByText('This is the text of a page of github.com').waitFor();
	check('a site that refuses is read as text', (await reader.locator('article h4').count()) > 2);
	check('nothing of its own page is in it', (await reader.locator('iframe, script').count()) === 0);
	await page.screenshot({ path: `${out}/reader-refused.png` });
	await page.keyboard.press('Escape');
	await reader.waitFor({ state: 'detached' });
	const [tab] = await Promise.all([
		page.context().waitForEvent('page'),
		page.getByRole('link', { name: 'Visit github.com' }).click()
	]);
	check('or visited, in a new tab', !!tab);
	await tab.close();
	// a site that's nothing to read, and a link in a note on Today
	await page.goto(`${B}/today`);
	await page.waitForLoadState('networkidle');
	await box.click();
	await page.keyboard.type(
		'Look at https://developer.mozilla.org/en-US/docs/Learn_web_development '
	);
	await page.keyboard.press('Enter');
	await page
		.locator('main li')
		.getByRole('link', { name: /developer.mozilla/ })
		.click();
	await reader
		.getByRole('heading', { name: 'Learn web development', exact: true })
		.first()
		.waitFor();
	check('a link in a note opens here too', await reader.locator('nav button').first().isVisible());
	await page.waitForTimeout(500);
	await page.screenshot({ path: `${out}/reader-mdn.png` });
	await page.context().close();
}

async function pictures() {
	const page = await signUp('pictures');
	await page.locator('[data-guided-tour]').waitFor();
	await page.keyboard.press('Escape');
	const box = page.getByRole('main').getByRole('textbox', { name: /^Capture/ });
	const pics = box.locator('.picture');
	const files = page.locator('main input[type=file]');
	const one = await page.screenshot({ clip: { x: 0, y: 0, width: 900, height: 420 } });
	for (const name of ['first.png', 'second.png']) {
		await files.setInputFiles({ name, mimeType: 'image/png', buffer: one });
		await box.getByRole('img', { name }).waitFor();
	}
	await page.waitForTimeout(400);
	await page.screenshot({ path: `${out}/pictures-box.png` });
	const pic = await pics.first().boundingBox();
	const x = await pics.first().getByRole('button').boundingBox();
	check('small while writing', !!pic && pic.height <= 140);
	check(
		'with an X in its top right corner',
		!!pic && !!x && x.y - pic.y < 12 && pic.x + pic.width - (x.x + x.width) < 12
	);
	await box.getByRole('button', { name: 'Remove first.png' }).click();
	check('the X takes out that one', (await pics.count()) === 1);
	check('the other stays', await box.getByRole('img', { name: 'second.png' }).isVisible());
	await page.keyboard.type('how it looks');
	await page.keyboard.press('Enter');
	const saved = page.locator('main li').getByRole('img', { name: 'second.png' });
	await saved.waitFor();
	await page.waitForTimeout(400);
	await page.screenshot({ path: `${out}/pictures-saved.png` });
	await saved.click();
	const reader = page.locator('[data-reader]');
	await reader.getByRole('img', { name: 'second.png' }).waitFor();
	await page.waitForTimeout(400);
	await page.screenshot({ path: `${out}/pictures-large.png` });
	check('a saved one opens large, here', page.context().pages().length === 1);
	await page.context().close();
}

/** A long page with pictures of another site: a loader, then the pictures, from our own files. */
async function pastedPictures() {
	const page = await signUp('pasted');
	await page.locator('[data-guided-tour]').waitFor();
	await page.keyboard.press('Escape');
	const png = await page.screenshot({ clip: { x: 0, y: 0, width: 600, height: 300 } });
	const site = createServer((req, res) => {
		if (req.url === '/moved.png') return res.writeHead(302, { location: '/a.png' }).end();
		const svg = req.url?.endsWith('.svg');
		res.setHeader('content-type', svg ? 'image/svg+xml' : 'image/png');
		setTimeout(() => res.end(svg ? '<svg/>' : png), 400);
	});
	await new Promise((done) => site.listen(0, () => done(null)));
	const at = `http://localhost:${/** @type {import('node:net').AddressInfo} */ (site.address()).port}`;
	/** @type {string[]} */
	const outside = [];
	page.on('request', (r) => r.url().startsWith(at) && outside.push(r.url()));
	const shown = `<p>Look: <a href="https://a.example/l"><code>list</code></a> <b><code>dict</code></b> <a href="https://a.example/m">https://a.example</a></p><img src="${at}/a.png" alt="First" width="600" height="300" style="width:48px;height:48px;object-fit:cover"><figure><img src="${at}/moved.png"></figure><img src="${at}/c.svg" alt="Drawn">`;
	const box = page.getByRole('main').getByRole('textbox', { name: /^Capture/ });
	const loader = page.getByRole('main').getByRole('status');
	await paste(box, docs.replace('</h1>', `</h1>${shown}`) + part(7).repeat(80), plain);
	await loader.filter({ hasText: 'Pasting…' }).waitFor();
	check('a long paste says it is being pasted', true);
	await loader.filter({ hasText: /Adding pictures: \d of 3/ }).waitFor();
	await page.screenshot({ path: `${out}/pasted-loader.png` });
	await page.getByText('One picture could not be copied').waitFor();
	await loader.waitFor({ state: 'detached' });
	check('its pictures are in the box', (await box.locator('.picture').count()) === 2);
	check(
		'one we cannot keep stays a link',
		await box.getByRole('link', { name: 'Drawn' }).isVisible()
	);
	await page.getByRole('main').getByRole('button', { name: 'Save', exact: true }).click();
	await page
		.getByRole('button', { name: /Read all of it/ })
		.first()
		.click();
	const pics = page.locator('[data-reader] [data-reading] [data-picture] img');
	await pics.nth(1).waitFor();
	await pics.first().scrollIntoViewIfNeeded();
	await page.waitForTimeout(500);
	check(
		'and in the article, loaded',
		await pics.evaluateAll(
			(all) =>
				all.length === 2 && all.every((i) => /** @type {HTMLImageElement} */ (i).naturalWidth > 0)
		)
	);
	await page.screenshot({ path: `${out}/pasted-article.png` });
	const sizes = await pics.evaluateAll((all) =>
		all.map((i) =>
			[i.clientWidth, i.clientHeight].map((n) => Math.round((n + 2) / 4) * 4).join('x')
		)
	);
	check(`as large as they were there (${sizes.join(', ')})`, sizes.join() === '48x48,600x300');
	check('nothing was loaded from the other site', outside.length === 0);

	await page.goto(`${B}/roadmap/new?start=empty`);
	await page.waitForLoadState('networkidle');
	await paste(
		page.locator('textarea[data-stop]').first(),
		docs.replace('</h1>', `</h1>${shown}`),
		plain
	);
	const sheet = page.getByRole('textbox', { name: 'On this stop' });
	await sheet.locator('.picture').nth(1).waitFor();
	check(
		'pasted on the name of a stop, they come too',
		(await sheet.locator('.picture').count()) === 2
	);
	site.close();
	await page.context().close();
}

/** Pastes a picture, as after a screenshot. @param {import('playwright').Locator} locator @param {string} name @param {string} base64 */
const pastePicture = (locator, name, base64) =>
	locator.evaluate(
		(el, [name, base64]) => {
			const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
			const data = new DataTransfer();
			data.items.add(new File([bytes], name, { type: 'image/png' }));
			el.focus();
			el.dispatchEvent(
				new ClipboardEvent('paste', { clipboardData: data, bubbles: true, cancelable: true })
			);
		},
		[name, base64]
	);

/** What works in a project works on a road: while drawing, walking, publishing and reading. */
async function road() {
	const page = await signUp('road');
	await page.locator('[data-guided-tour]').waitFor();
	await page.keyboard.press('Escape');
	const shot = (await page.screenshot({ clip: { x: 0, y: 0, width: 900, height: 420 } })).toString(
		'base64'
	);
	await page.goto(`${B}/roadmap/new?start=empty`);
	await page.waitForLoadState('networkidle');
	const stops = page.locator('textarea[data-stop]');
	const sheet = page.getByRole('textbox', { name: 'On this stop' });
	await stops.first().fill('Look around');
	await pastePicture(stops.first(), 'stop.png', shot);
	await sheet.getByRole('img', { name: 'stop.png' }).waitFor();
	check('a picture pasted on a stop goes on its page', true);
	check(
		'with an X there too',
		await sheet.getByRole('button', { name: 'Remove stop.png' }).isVisible()
	);
	// steps: a picture, a list, a page to read, an address in the name
	await page.getByRole('button', { name: 'Add a step' }).click();
	const steps = page.locator('[data-part] [data-title]');
	await steps.last().fill('See this');
	await pastePicture(steps.last(), 'step.png', shot);
	const note = page.getByRole('textbox', { name: 'Note', exact: true });
	await note.getByRole('img', { name: 'step.png' }).waitFor();
	check(
		'a step takes pictures, with an X',
		await note.getByRole('button', { name: 'Remove step.png' }).isVisible()
	);
	await page.getByRole('button', { name: 'Add a step' }).click();
	await paste(
		steps.last(),
		'',
		'Buy paper\nRead https://docs.python.org/3/tutorial/introduction.html#using-python-as-a-calculator\nWhich pen?'
	);
	await page.waitForTimeout(300);
	check('a list pasted on a step is steps', (await steps.count()) === 4);
	await page.getByRole('button', { name: 'Add a step' }).click();
	await paste(steps.last(), docs, plain);
	await page.waitForTimeout(300);
	check('a page pasted on a step goes under it', (await steps.count()) === 5);
	check('and names it', (await steps.last().inputValue()) === 'An informal introduction');
	// a whole chat on a new stop
	const before = await stops.count();
	await stops.last().press('Enter');
	await paste(
		stops.last(),
		'',
		`You said:\nhelp me learn\n\nChatGPT said:\n${'Start small.\n\n'.repeat(40)}`
	);
	await page.waitForTimeout(300);
	check('a chat pasted on a stop is not forty stops', (await stops.count()) <= before + 1);
	await stops.last().fill('The chat');
	await page.getByLabel('Name', { exact: true }).fill('Same as a project');
	await stops.first().click();
	await page.waitForTimeout(300);
	await page.screenshot({ path: `${out}/road-editor.png`, fullPage: true });

	// walking it before it's saved, then the road itself
	const reader = page.locator('[data-reader]');
	const large = async (/** @type {string} */ where, /** @type {string} */ name) => {
		await page.locator('main, [data-reading]').getByRole('img', { name }).first().click();
		await reader.getByRole('img', { name }).waitFor();
		check(`${where}: a picture opens large, here`, page.context().pages().length === 1);
		await page.keyboard.press('Escape');
		await reader.waitFor({ state: 'detached' });
	};
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await page.waitForURL(/\/roadmap\/[0-9a-f-]{36}$/);
	await page.waitForLoadState('networkidle');
	await page.screenshot({ path: `${out}/road-own.png`, fullPage: true });
	await large('on the road', 'stop.png');
	check(
		'an address in a step can be read here or visited',
		(await page.getByRole('link', { name: 'Visit docs.python.org' }).count()) === 1
	);

	// in the project its long address stays inside the narrow list of open loops
	const own = page.url();
	await page.goto(`${B}/projects/same-as-a-project`);
	await page.waitForLoadState('networkidle');
	const wide = await page
		.locator('main li a[href*="docs.python.org"]')
		.evaluateAll((all) =>
			all.map(
				(a) =>
					a.getBoundingClientRect().right -
					(a.closest('ul')?.parentElement?.closest('ul')?.getBoundingClientRect().right ?? 0)
			)
		);
	check('a long address in a step stays in its list', wide.length > 1 && wide.every((w) => w <= 0));
	await page.screenshot({ path: `${out}/road-project.png`, fullPage: true });
	await page.goto(own);
	await page.waitForLoadState('networkidle');

	// publishing, and as others read it
	await page
		.getByRole('link', { name: 'Publish' })
		.or(page.getByRole('button', { name: 'Publish' }))
		.first()
		.click();
	await page.waitForURL(/publish/);
	await page.waitForLoadState('networkidle');
	await page.screenshot({ path: `${out}/road-publish.png`, fullPage: true });
	check(
		'publishing: pictures have their X',
		(await page.getByRole('button', { name: 'Remove stop.png' }).count()) === 1
	);
	check(
		'publishing: a long text shows its beginning',
		(await page.locator('main [data-long-text]').count()) >= 1
	);
	await large('publishing', 'step.png');
	await page.getByPlaceholder('The name readers see').fill('Reader');
	await page.getByRole('button', { name: 'Publish', exact: true }).click();
	const sure = page.getByRole('alertdialog').or(page.getByRole('dialog'));
	await sure.getByRole('button', { name: 'Publish', exact: true }).click();
	const live = page.getByRole('link', { name: 'Open it' });
	await live.waitFor();
	const href = (await live.getAttribute('href')) ?? '';
	const guest = await (await browser.newContext()).newPage();
	guest.setDefaultTimeout(15_000);
	await guest.goto(new URL(href, B).href);
	await guest.waitForLoadState('networkidle');
	await guest.screenshot({ path: `${out}/road-public.png`, fullPage: true });
	const seen = guest.getByRole('img', { name: 'stop.png' }).first();
	await seen.scrollIntoViewIfNeeded();
	await guest.waitForFunction(
		() =>
			/** @type {HTMLImageElement | null} */ (document.querySelector('img[alt="stop.png"]'))
				?.naturalWidth
	);
	await seen.click();
	await guest.locator('[data-reader]').getByRole('img', { name: 'stop.png' }).waitFor();
	check('published: others see the pictures, and large', true);
	await guest.context().close();
	await page.context().close();
}

/** Contents written in a page lead to their headings, and a very long text is one note. */
async function contents() {
	const page = await signUp('contents');
	await page.locator('[data-guided-tour]').waitFor();
	await page.keyboard.press('Escape');
	const reader = page.locator('[data-reader]');
	const box = page.getByRole('main').getByRole('textbox', { name: /^Capture/ });
	/** @param {string} name */
	const atTop = (name) =>
		page.waitForFunction((name) => {
			const pane = document.querySelector('[data-reader] [data-reading]');
			const h = [...(pane?.querySelectorAll('h3, h4, h5') ?? [])].find((x) =>
				x.textContent?.includes(name)
			);
			if (!pane || !h || !pane.scrollTop) return false;
			const y = h.getBoundingClientRect().top - pane.getBoundingClientRect().top;
			return y > -5 && y < pane.clientHeight / 2;
		}, name);

	// pasted, with whole addresses as a browser copies them
	const at = 'https://docs.example.com/page';
	const toc = `<ul>${[1, 2, 3, 4, 5, 6].map((n) => `<li><a href="${at}#p${n}">Go to ${n}</a></li>`).join('')}</ul>`;
	const parts = [1, 2, 3, 4, 5, 6].map((n) => part(n).replace('<h2>', `<h2 id="p${n}">`));
	await paste(box, `<h1>With contents</h1>${toc}${parts.join('')}`, plain);
	await page.keyboard.press('Enter');
	const note = page.locator('main [data-long-text]').first();
	await note.waitFor();
	check(
		'its own contents are left out of what is shown',
		!(await note.innerText()).includes('Go to 4')
	);
	await note.getByRole('button', { name: /Read all of it/ }).click();
	const nav = reader.getByRole('navigation', { name: 'Contents' });
	await nav.waitFor();
	check(
		'and out of the reader',
		!(await reader.locator('article').innerText()).includes('Go to 4')
	);
	check('ours has every part', (await nav.locator('button').count()) === 6);
	await page.waitForTimeout(400);
	await page.screenshot({ path: `${out}/reader-ours.png` });
	await nav.getByRole('button', { name: /Part 6/ }).click();
	await page.waitForTimeout(1200);
	check(
		'the last one is marked, however short',
		(await nav.locator('[aria-current]').innerText()).includes('Part 6')
	);
	await page.setViewportSize({ width: 390, height: 800 });
	check('on a phone it is out of the way', !(await nav.isVisible()));
	await reader.getByRole('button', { name: 'Contents' }).click();
	const small = page.locator('[data-slot="popover-content"]');
	await small.waitFor();
	await page.waitForTimeout(300);
	await page.screenshot({ path: `${out}/reader-ours-phone.png` });
	await small.getByRole('button', { name: /Part 3/ }).click();
	await atTop('Part 3');
	check('and leads there from its button', !(await small.isVisible()));
	await page.setViewportSize({ width: 1280, height: 860 });
	await page.keyboard.press('Escape');
	await reader.waitFor({ state: 'detached' });

	// a page of another site, read as text
	await box.click();
	await page.keyboard.type('See https://github.com/sindresorhus/awesome ');
	await page.keyboard.press('Enter');
	await page
		.locator('main li')
		.getByRole('link', { name: /sindresorhus/ })
		.click();
	await reader.locator('nav').getByRole('button', { name: 'Databases', exact: true }).click();
	await atTop('Databases');
	await page.waitForTimeout(900);
	check(
		'a site read as text has ours too',
		(await reader
			.locator('article')
			.getByRole('link', { name: 'Databases', exact: true })
			.count()) === 0
	);
	await page.screenshot({ path: `${out}/reader-contents.png` });
	await page.keyboard.press('Escape');
	await reader.waitFor({ state: 'detached' });

	// more than the 100,000 characters that were once the most
	const long = `# Very long\n\n${`${prose.repeat(3)}\n\n`.repeat(520)}`;
	const start = Date.now();
	await paste(box, '', long);
	await page.locator('main button[aria-label="Save"]').click();
	await page.locator('main [data-long-text]').filter({ hasText: 'Very long' }).waitFor();
	check(`a text of ${long.length} characters is one note (${Date.now() - start} ms)`, true);
	const refused = await page.evaluate(async () => {
		const body = new FormData();
		body.set('text', 'a'.repeat(500_001));
		body.set('whole', '1');
		const headers = { 'x-sveltekit-action': 'true', accept: 'application/json' };
		const res = await fetch('/items?/capture', { method: 'POST', body, headers });
		return res.text();
	});
	check('a longer one says how much fits', refused.includes('holds up to 500,000 characters'));
	await page.context().close();
}

const all = { tour, phone, reading, pictures, pastedPictures, road, contents };
await Promise.all(
	Object.entries(all).map(([name, run]) =>
		run().catch((/** @type {Error} */ e) =>
			results.push(`FAIL  ${name}: ${e.message.split('\n').slice(0, 6).join(' ')}`)
		)
	)
);
await browser.close();
console.log(results.join('\n'));
if (errors.length) console.log(`\nErrors in the page:\n${errors.join('\n')}`);
process.exit(results.some((r) => r.startsWith('FAIL')) || errors.length ? 1 : 0);
