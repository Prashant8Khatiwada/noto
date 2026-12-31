// Highlights, bookmarks and reading time in a real browser, with the clock turned by hand.
//   pnpm exec node tests/smoke/reading-marks.mjs [screenshot-dir]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const B = process.env.BASE ?? 'http://localhost:5173';
const out = process.argv[2] ?? 'test-results/reading-marks';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
/** @type {string[]} */
const results = [];
/** @param {string} name @param {boolean} cond */
const check = (name, cond) => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
/** @param {import('playwright').Page} p @param {string} path */
const getJson = async (p, path) => {
	/** @type {unknown} */
	const got = await (await p.request.get(`${B}${path}`)).json();
	return /** @type {{notes: {id: string}[], marks: {id: string}[], seconds: number}} */ (got);
};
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
	await page.fill('input[name=email]', `marks-${who}-${Date.now()}@example.com`);
	await page.fill('input[name=password]', 'password123');
	await page.click('button:has-text("Create account")');
	await page.waitForURL('**/today');
	await page.locator('[data-guided-tour]').waitFor();
	await page.keyboard.press('Escape');
	return page;
}
const filler = 'Lists keep things in order, and you can change them whenever you like. ';
const text = [
	'# All about lists',
	'The first paragraph has a **remarkable** thought in it.',
	...Array.from({ length: 24 }, (_, i) => `## Part ${i + 1}\n\n${filler.repeat(6)}`),
	'The very last words stand here.'
].join('\n\n');

const [page, other] = await Promise.all([signUp('me'), signUp('other')]);
try {
	const saved = await page.request.post(`${B}/items?/capture`, {
		headers,
		form: { text, whole: '1' }
	});
	check('the text is there', saved.ok());
	await page.goto(`${B}/today`);
	await page.waitForLoadState('networkidle');
	await page.clock.install();
	const reader = page.locator('[data-reader]');
	const start = async () => {
		await reader
			.getByRole('button', { name: /^(Start reading|Continue reading|Read again)$/ })
			.click();
		await page.clock.runFor(1200);
	};
	const open = async () => {
		await page
			.getByRole('button', { name: /Read all of it/ })
			.first()
			.click();
		await reader.locator('.doc').waitFor();
		// it grows into place, whatever the clock says
		await page.waitForTimeout(500);
		await page.clock.runFor(1200);
	};
	const scroller = reader.locator('.doc').locator('xpath=ancestor::*[@data-reading][1]');
	/** Chooses words as a mouse would. @param {string} words */
	const choose = async (words) => {
		const box = await page.evaluate((w) => {
			const root = document.querySelector('[data-reader] .doc');
			const walk = document.createTreeWalker(/** @type {Node} */ (root), NodeFilter.SHOW_TEXT);
			for (let n = walk.nextNode(); n; n = walk.nextNode()) {
				const i = (n.textContent ?? '').indexOf(w);
				if (i < 0) continue;
				const r = document.createRange();
				r.setStart(n, i);
				r.setEnd(n, i + w.length);
				const b = r.getBoundingClientRect();
				return { x: b.left, y: b.top + b.height / 2, end: b.right };
			}
			return null;
		}, words);
		if (!box) throw new Error(`No ${words}`);
		await page.mouse.move(box.x + 1, box.y);
		await page.mouse.down();
		await page.mouse.move(box.end - 1, box.y, { steps: 5 });
		await page.mouse.up();
		await page.clock.runFor(400);
		return box;
	};
	const painted = () =>
		page.evaluate(() =>
			['yellow', 'green', 'blue', 'pink']
				.flatMap((c) => {
					/** @type {string[]} */
					const all = [];
					for (const r of CSS.highlights.get(`read-${c}`) ?? [])
						if (r instanceof Range) all.push(`${c}:${r.cloneContents().textContent}`);
					return all;
				})
				.join('|')
		);
	await open();
	const size = await reader
		.locator('.reading-text')
		.evaluate((e) => `${getComputedStyle(e).fontSize} ${getComputedStyle(e).maxWidth}`);
	check(`without a theme it has its size and width too (${size})`, size === '17px 704px');
	const bar = page.locator('[data-marks-bar]');
	const box = await choose('first paragraph');
	await bar.waitFor();
	await page.screenshot({ path: `${out}/bar.png` });
	const loaded = page.waitForResponse((r) => r.url().includes('/reading/marks'));
	await bar.getByRole('button', { name: 'Green' }).click();
	check('marks are saved', (await loaded).ok());
	await page.clock.runFor(200);
	check(
		`chosen words get a colour (${await painted()})`,
		(await painted()) === 'green:first paragraph'
	);
	check('and the bar goes', !(await bar.isVisible()));

	await page.mouse.click(box.x + 20, box.y);
	await bar.waitFor();
	await page.screenshot({ path: `${out}/change.png` });
	await bar.getByRole('button', { name: 'Pink' }).click();
	await page.clock.runFor(200);
	check('a click on them changes it', (await painted()) === 'pink:first paragraph');

	await choose('remarkable');
	await page.keyboard.press('h');
	await page.clock.runFor(200);
	check('H highlights too', (await painted()).includes('yellow:remarkable'));

	// ---- a note on a highlight
	await page.mouse.click(box.x + 20, box.y);
	await bar.getByRole('button', { name: 'Write a note' }).click();
	const area = bar.getByRole('textbox', { name: 'Your note' });
	await area.pressSequentially('bhf: worth it');
	await page.waitForTimeout(200);
	await page.screenshot({ path: `${out}/note.png` });
	check(
		'all of the note is in sight',
		await bar.evaluate((e) => {
			const b = e.getBoundingClientRect();
			const p = e.closest('[data-reading]')?.getBoundingClientRect();
			return !!p && b.top >= p.top && b.bottom <= p.bottom;
		})
	);
	check('letters go in the note, not to the reader', (await area.inputValue()) === 'bhf: worth it');
	await page.keyboard.press('Escape');
	await page.clock.runFor(300);
	check(
		'Esc closes the note, not the reader',
		(await reader.isVisible()) && !(await bar.isVisible())
	);
	const sign = reader.locator('[data-noted]');
	check('a sign stands beside the line', (await sign.count()) === 1);
	await sign.click();
	check('and shows it', await bar.getByText('bhf: worth it').isVisible());
	await page.waitForTimeout(200);
	await page.screenshot({ path: `${out}/noted.png` });
	await page.keyboard.press('Escape');

	await scroller.evaluate((e) => {
		const h = [...e.querySelectorAll('.doc h2, .doc h3, .doc h4')].find(
			(x) => x.textContent?.trim() === 'Part 12'
		);
		e.scrollBy(0, (h?.getBoundingClientRect().top ?? 0) - e.getBoundingClientRect().top - 20);
	});
	await page.clock.runFor(300);
	const mark = reader.getByRole('button', { name: 'Bookmark', exact: true });
	await mark.click();
	await page.clock.runFor(200);
	check('a place is bookmarked', (await mark.getAttribute('aria-pressed')) === 'true');
	check('it hangs in the margin', (await page.locator('[data-flag]').count()) === 1);
	await page.screenshot({ path: `${out}/bookmark.png` });
	await scroller.evaluate((e) => e.scrollTo(0, 0));
	await page.waitForTimeout(150);
	await page.clock.runFor(300);
	check('elsewhere there is none', (await mark.getAttribute('aria-pressed')) === 'false');
	await reader.getByRole('button', { name: 'Highlights and bookmarks' }).click();
	const list = page.getByRole('list', { name: 'Your marks' });
	check(
		'a bookmark has the name of its heading',
		/^Part \d+$/.test((await list.getByRole('listitem').last().innerText()).trim())
	);
	check('with the note', await list.getByText('bhf: worth it').isVisible());
	check('all are listed', (await list.getByRole('listitem').count()) === 3);
	await page.waitForTimeout(400);
	await page.screenshot({ path: `${out}/list.png` });
	await list.getByRole('listitem').last().getByRole('button').first().click();
	await page.clock.runFor(1500);
	await page.waitForTimeout(700);
	await page.clock.runFor(300);
	check('a click goes there', (await mark.getAttribute('aria-pressed')) === 'true');

	// ---- time
	const said = () =>
		reader
			.locator('[data-spent]')
			.innerText()
			.then((t) => t.trim().replace(/\s+/g, ' '));
	/** @param {string} t */
	const secondsIn = (t) => {
		const [m, s] = (t.match(/(\d+):(\d\d)/) ?? []).slice(1).map(Number);
		return m * 60 + s;
	};
	/** @param {string} a @param {string} b */
	const near = (a, b) => Math.abs(secondsIn(a) - secondsIn(b)) <= 4;
	const doc0 = async () => {
		const { notes: all } = await getJson(page, '/reading');
		return `/reading/marks?doc=note:${all[0].id}`;
	};
	const where = await doc0();
	const still = page.locator('[data-pause]');
	const dark = page.locator('[data-still]');
	// opened only to look at it
	await page.waitForTimeout(1200);
	for (let i = 0; i < 5; i++) {
		await page.clock.runFor(10_000);
		await page.mouse.move(700, 480 + i);
	}
	check('looking at it counts nothing', (await getJson(page, where)).seconds === 0);
	for (let i = 0; i < 9 && !(await still.isVisible()); i++) {
		await page.clock.runFor(10_000);
		await page.mouse.move(700, 480 + i);
	}
	check(
		'who reads on is offered to count it',
		await still.getByText(/2 min in already/).isVisible()
	);
	await page.waitForTimeout(400);
	await page.screenshot({ path: `${out}/forgot.png` });
	await still.getByRole('button', { name: 'Just looking' }).click();
	const nav = reader.getByRole('navigation', { name: 'Contents' });
	const wasThere = await nav.isVisible();
	await start();
	check('Start reading: the contents stay on the left', wasThere && (await nav.isVisible()));
	check(`and the time runs (${await said()})`, /^0:0\d of 9 min$/.test(await said()));
	await page.waitForTimeout(400);
	await page.screenshot({ path: `${out}/started.png` });
	/** what's saved, once it is @param {() => Promise<unknown>} during */
	const counted = async (during) => {
		await page.clock.runFor(31_000);
		await page.waitForTimeout(200);
		const { seconds: from } = await getJson(page, where);
		await during();
		await page.mouse.wheel(0, 1);
		await page.waitForTimeout(100);
		await page.clock.runFor(31_000);
		await page.waitForTimeout(200);
		// the half minutes around it are read too
		return (await getJson(page, where)).seconds - from - 31;
	};
	// the way to the bookmark is over: scrolling is a sign of someone
	await page.waitForTimeout(1200);
	await page.mouse.move(700, 500);
	const busy = await counted(async () => {
		for (let i = 0; i < 4; i++) {
			await page.clock.runFor(20_000);
			await page.mouse.move(700, 500 + i);
		}
	});
	check(`time is counted while they do something (${busy} s)`, Math.abs(busy - 80) <= 35);
	const talk = await counted(() => page.clock.runFor(400_000));
	check(`of a talk only what the screen takes (${talk} s)`, talk < 175);

	const secondsNow = async () => {
		await page.clock.runFor(31_000);
		await page.waitForTimeout(250);
		return (await getJson(page, where)).seconds;
	};
	const touch = async () => {
		await page.mouse.wheel(0, 1);
		await page.waitForTimeout(100);
	};
	await page.clock.runFor(250_000);
	check('after a while it goes dark and says so', await dark.getByText('Paused').isVisible());
	await page.waitForTimeout(400);
	await page.screenshot({ path: `${out}/still.png` });
	const stood = await said();
	await page.clock.runFor(400_000);
	check(`and stands still (${stood} / ${await said()})`, stood === (await said()));
	await touch();
	const ask = still.getByText(/You were quiet for \d+ min/);
	check('back later, it asks how much was read', await ask.isVisible());
	await page.waitForTimeout(400);
	await page.screenshot({ path: `${out}/missed.png` });
	await still.getByRole('button', { name: 'None' }).click();
	await page.clock.runFor(1500);
	check('none adds nothing', near(await said(), stood) && !(await still.isVisible()));

	const then = await secondsNow();
	while (!(await dark.isVisible())) await page.clock.runFor(5000);
	await page.mouse.move(640, 420);
	await page.waitForTimeout(150);
	check('any move wakes it', !(await dark.isVisible()));
	check('back at once, it asks nothing', !(await ask.isVisible()));
	const quick = (await secondsNow()) - then;
	check(`and all of it counts (${quick} s)`, quick >= 90 && quick <= 260);

	// another window in front
	const front = async (/** @type {boolean} */ on) => {
		await page.evaluate((has) => (document.hasFocus = () => has), on);
		await page.clock.runFor(1500);
	};
	await touch();
	const early = await secondsNow();
	await touch();
	await front(false);
	await page.clock.runFor(20_000);
	await front(true);
	await touch();
	const glance = (await secondsNow()) - early;
	check(`a look elsewhere counts (${glance} s)`, glance >= 50);
	await touch();
	await front(false);
	const beside = await said();
	await page.clock.runFor(240_000);
	check('longer it stands still', near(beside, await said()));
	check('and says so', await dark.isVisible());
	await front(true);
	check('back, it is light again', !(await dark.isVisible()));
	check('and asks', await still.getByText(/You were away for 4 min/).isVisible());
	await touch();
	await secondsNow();
	check('unanswered, the question goes', !(await still.isVisible()));

	// stopped by hand
	await touch();
	await reader.getByRole('button', { name: 'Pause', exact: true }).click();
	await page.clock.runFor(1500);
	const at = await said();
	check(`the clock is a button that stops it (${at})`, /^Paused at \d+:\d\d of 9 min/.test(at));
	await page.waitForTimeout(300);
	await page.screenshot({ path: `${out}/held.png` });
	await touch();
	await page.clock.runFor(300_000);
	check(
		'it is dark until they say so',
		at === (await said()) && (await dark.getByText('Paused').isVisible())
	);
	await page.screenshot({ path: `${out}/held-dark.png` });
	await dark.getByRole('button', { name: 'Continue reading' }).click();
	await page.clock.runFor(1500);
	check('its button goes on', !(await dark.isVisible()) && !(await said()).startsWith('Paused'));
	await page.keyboard.press('p');
	await page.clock.runFor(300);
	check('P stops it too', await dark.isVisible());
	await page.keyboard.press('p');
	await page.clock.runFor(1500);
	check(
		'nothing beside the clock ends it',
		!(await reader
			.locator('header')
			.getByRole('button', { name: /Done|Finish/ })
			.count())
	);
	check('P goes on', !(await said()).startsWith('Paused'));
	await scroller.evaluate((e) => {
		const flag = /** @type {HTMLElement} */ (e.querySelector('[data-flag]'));
		e.scrollTo(0, flag.offsetTop - 100);
	});
	await page.waitForTimeout(200);
	await page.clock.runFor(1500);
	const minutesIn = (/** @type {string} */ t) => Number(t.match(/^(\d+)/)?.[1] ?? 0);
	const sofar = minutesIn(await said());

	// ---- another day
	const stop = await page.evaluate(() => {
		const flag = document.querySelector('[data-reader] [data-flag]')?.getBoundingClientRect();
		const box = document.querySelector('[data-reader] [data-reading]')?.getBoundingClientRect();
		return flag && box ? Math.round(flag.top - box.top) : NaN;
	});
	const posted = page.waitForResponse((r) => r.url().includes('/reading/time'));
	await reader.getByRole('button', { name: 'Close' }).click();
	check('time is saved', (await posted).ok());
	await page.reload();
	await page.waitForLoadState('networkidle');
	await open();
	await page.waitForFunction(() => (CSS.highlights.get('read-pink')?.size ?? 0) > 0);
	await page.clock.runFor(1200);
	check(
		'the marks are still there',
		(await painted()) === 'yellow:remarkable|pink:first paragraph'
	);
	const resumed = page.locator('[data-resumed]');
	check('it opens where they stopped', await reader.locator('[data-flag]').first().isVisible());
	const spot = await page.evaluate(() => {
		const flag = document.querySelector('[data-reader] [data-flag]')?.getBoundingClientRect();
		const box = document.querySelector('[data-reader] [data-reading]')?.getBoundingClientRect();
		return flag && box ? Math.round(flag.top - box.top) : NaN;
	});
	check(`to the line (${stop} / ${spot})`, Math.abs(spot - stop) <= 3);
	check('and says so', await resumed.isVisible());
	check(
		'what was begun goes on',
		await reader.getByRole('button', { name: 'Continue reading' }).isVisible()
	);
	await page.waitForTimeout(300);
	await page.screenshot({ path: `${out}/resumed.png` });
	await reader.getByRole('button', { name: 'Start from the top' }).click();
	await page.clock.runFor(1500);
	check('or from the top', (await scroller.evaluate((e) => e.scrollTop)) === 0);
	check('the note is still there', (await reader.locator('[data-noted]').count()) === 1);
	await start();
	check(`and the time (${await said()})`, [sofar, sofar + 1].includes(minutesIn(await said())));

	// closed and opened again at once, a little each time
	const total = async () => {
		const { notes: all } = await getJson(page, '/reading');
		return (await getJson(page, `/reading/marks?doc=note:${all[0].id}`)).seconds;
	};
	const had = await total();
	const shown = [];
	for (let i = 0; i < 4; i++) {
		await reader.getByRole('button', { name: 'Close' }).click();
		await open();
		await start();
		await page.clock.runFor(25_000);
		shown.push(await said());
	}
	await reader.getByRole('button', { name: 'Close' }).click();
	await page.waitForTimeout(500);
	const more = (await total()) - had;
	check(`every bit is added (${more} s; ${shown.join(', ')})`, more >= 100 && more < 125);
	check(
		'and none of it looks like a new start',
		shown.every((t) => minutesIn(t) >= sofar)
	);

	// one that can't be saved goes with the next
	await page.route('**/reading/time', (r) => r.abort());
	await open();
	await start();
	await page.clock.runFor(20_000);
	await reader.getByRole('button', { name: 'Close' }).click();
	await page.waitForTimeout(300);
	await page.unroute('**/reading/time');
	await open();
	await start();
	await page.clock.runFor(5000);
	await reader.getByRole('button', { name: 'Close' }).click();
	await page.waitForTimeout(500);
	const later = (await total()) - had - more;
	check(`what could not be saved comes later (${later} s)`, later >= 25);

	// the note is changed: the marks move along
	const { notes } = await getJson(page, `/reading`);
	const changed = await page.request.post(`${B}/items?/saveNote`, {
		headers,
		form: {
			id: notes[0].id,
			threadId: '',
			title: 'All about lists',
			tags: '',
			text: `Something new comes first.\n\n${text.split('\n\n').slice(1).join('\n\n')}`
		}
	});
	check('the text is changed', changed.ok());
	await page.reload();
	await page.waitForLoadState('networkidle');
	await open();
	await page.waitForFunction(() => (CSS.highlights.get('read-pink')?.size ?? 0) > 0);
	check('and they moved along', (await painted()) === 'yellow:remarkable|pink:first paragraph');
	await reader.getByRole('button', { name: 'Close' }).click();
	await page.getByRole('button', { name: 'Sticky notes' }).click();
	await page.getByRole('tab', { name: /Reading/ }).click();
	await page.getByText(/\d+ (of 9 min|min so far) · 3 marks/).waitFor();
	check('the list of reading says so', await page.getByText(/You read for \d+ min/).isVisible());
	await page.clock.runFor(600);
	await page.screenshot({ path: `${out}/board.png` });

	// nobody else's
	const doc = `note:${notes[0].id}`;
	const theirs = await getJson(other, `/reading/marks?doc=${doc}`);
	check('nobody else sees them', !theirs.marks.length && !theirs.seconds);
	const mine = await getJson(page, `/reading/marks?doc=${doc}`);
	await other.request.delete(`${B}/reading/marks`, {
		headers: { origin: B },
		data: { id: mine.marks[0].id }
	});
	const after = await getJson(page, `/reading/marks?doc=${doc}`);
	check('or takes them off', after.marks.length === 3);

	await page.getByRole('button', { name: 'Close sticky notes' }).click();
	await page.setViewportSize({ width: 390, height: 844 });
	await open();
	await start();
	check('phone: nothing sticks out', await reader.evaluate((e) => e.scrollWidth <= e.clientWidth));
	await page.screenshot({ path: `${out}/phone.png` });
	await page.keyboard.press('p');
	await page.clock.runFor(1200);
	await page.setViewportSize({ width: 360, height: 740 });
	await page.waitForTimeout(300);
	check('also when it stands still', await reader.evaluate((e) => e.scrollWidth <= e.clientWidth));
	await page.screenshot({ path: `${out}/phone-held.png` });
	await page.keyboard.press('p');
	await page.clock.runFor(300);
	const end = reader.locator('[data-end]').getByRole('button', { name: 'Done' });
	await end.click();
	const sheet = page.locator('[data-finish]');
	await sheet.getByText('Finished reading?').waitFor();
	await page.waitForTimeout(400);
	check('phone: how it went fits', await sheet.evaluate((e) => e.scrollWidth <= e.clientWidth));
	await page.screenshot({ path: `${out}/phone-done.png` });
	const unfinished = await getJson(page, `/reading/marks?doc=${doc}`);
	await sheet.getByRole('button', { name: 'Not yet' }).click();
	await sheet.waitFor({ state: 'detached' });
	check(
		'"Not yet" finishes nothing',
		unfinished.times === 0 && (await reader.locator('[data-spent]').isVisible())
	);
	await reader.getByRole('button', { name: 'Close' }).click();

	const gone = await page.request.post(`${B}/items?/delete`, {
		headers,
		form: { id: notes[0].id }
	});
	const left = await getJson(page, `/reading/marks?doc=${doc}`);
	check('deleted with the note', gone.ok() && !left.marks.length);
} catch (e) {
	await page.screenshot({ path: `${out}/failed.png` });
	results.push(`FAIL  ${/** @type {Error} */ (e).message.split('\n').slice(0, 6).join(' ')}`);
}
await browser.close();
console.log(results.join('\n'));
process.exit(results.some((r) => r.startsWith('FAIL')) ? 1 : 0);
