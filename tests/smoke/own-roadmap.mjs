// Writing a roadmap in a real browser: keys, a pasted list, ticking, and its project.
//   BASE=http://localhost:5173 node tests/smoke/own-roadmap.mjs
import { chromium } from 'playwright';

const B = process.env.BASE ?? 'http://localhost:5173';
let failed = 0;
const check = (name, good, got = '') => {
	console.log(`${good ? 'PASS' : 'FAIL'}  ${name}${good ? '' : `  (got: ${got})`}`);
	if (!good) failed++;
};
const browser = await chromium.launch();
const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await p.addInitScript("try{localStorage.setItem('sketchroad:toured','1')}catch{}");
p.setDefaultTimeout(8000);
const errors = [];
p.on('pageerror', (e) => errors.push(e.message));
const go = async (u) => {
	await p.goto(B + u);
	await p.waitForLoadState('networkidle');
};
await go('/register');
await p.fill('input[name=name]', 'Own Road');
await p.fill('input[name=email]', `own-road-${Date.now()}@example.com`);
await p.fill('input[name=password]', 'password123');
await p.click('button:has-text("Create account")');
await p.waitForURL('**/today');

await go('/roadmap/new');
check(
	'says what a road can be for',
	await p.getByRole('link', { name: /Go somewhere/ }).isVisible()
);
await p.getByRole('link', { name: /Anything at all/ }).click();
await p.waitForURL('**start=empty');
const names = p.locator('textarea[data-stop]');
const written = async () =>
	(await Promise.all((await names.all()).map((l) => l.inputValue()))).join(' ');
const key = (/** @type {string} */ k) => p.keyboard.press(k);
await p.waitForTimeout(1200); // the road draws itself first
await names.first().click();
for (const name of ['A', 'E', 'H']) {
	await p.keyboard.type(name);
	if (name !== 'H') await key('Enter');
	await p.waitForTimeout(100);
}
check('Enter makes the next stop', (await written()) === 'A E H', await written());
const way = async (/** @type {number} */ after, /** @type {RegExp} */ what) => {
	await p.getByRole('button', { name: `Add after stop ${after}` }).click();
	await p.getByRole('menuitem', { name: what }).click();
	await p.waitForTimeout(300);
};
await way(1, /A stop/);
await p.keyboard.type('D');
check('a + puts one in between', (await written()) === 'A D E H', await written());
await key('Alt+ArrowLeft');
await p.waitForTimeout(300);
check('Alt and an arrow move it', (await written()) === 'D A E H', await written());
const centre = async (/** @type {RegExp} */ name) => {
	const b = await p.getByRole('button', { name }).boundingBox();
	return b ? [b.x + b.width / 2, b.y + b.height / 2] : [0, 0];
};
const [x1, y1] = await centre(/Open stop 1/);
const [x2, y2] = await centre(/Open stop 2/);
await p.mouse.move(x1, y1);
await p.mouse.down();
await p.mouse.move(x2, y2, { steps: 12 });
await p.mouse.up();
await p.waitForTimeout(900); // the line springs back
check('a ring is dragged along the road', (await written()) === 'A D E H', await written());
await p.mouse.move(...(await centre(/Open stop 2/)));
await p.mouse.down();
await p.mouse.move(...(await centre(/Open stop 1/)), { steps: 12 });
await p.mouse.up();
await p.waitForTimeout(900);

// what's in a stop
const put = (/** @type {string} */ name) =>
	p
		.getByRole('group', { name: 'Put in this stop' })
		.getByRole('button', { name, exact: true })
		.click();
const open = async (/** @type {number} */ n) => {
	await p.getByRole('button', { name: new RegExp(`Open stop ${n}`) }).click();
	await p.waitForTimeout(150);
};
await open(2);
await p.getByLabel('Written above it').fill('Day 1');
await p.getByRole('button', { name: 'Its picture on the road' }).click();
await p.getByRole('button', { name: 'Mountain', exact: true }).click();
await p.getByRole('textbox', { name: 'On this stop' }).click();
await p.keyboard.type('Anything at all');
await key('Shift+Enter');
await p.keyboard.type('[B');
await put('Link');
await p.waitForTimeout(150);
await p.keyboard.type('example.com/b');
await key('Enter');
await p.waitForTimeout(150);
await p.keyboard.type('Read B');
await put('Pick one');
await p.waitForTimeout(150);
await p.keyboard.type('Which');
await key('ArrowDown');
await p.keyboard.type('C');
await key('ArrowDown');
await p.keyboard.type('Z');
await open(3);
await way(3, /A step/);
await p.keyboard.type('F');
await key('Enter');
await p.waitForTimeout(150);
await p.keyboard.type('G');
await key('Tab');
const marks = async (/** @type {string} */ name) =>
	p.getByRole('button', { name: `Open step: ${name}`, exact: true }).count();
check('a step is a mark on the road', (await marks('F')) === 1);
check('what is under a step is not', (await marks('G')) === 0);
await open(1);
await p.getByRole('button', { name: 'Open step: F' }).click();
await p.waitForTimeout(300);
const at = await p.locator('input:focus, textarea:focus').inputValue();
check('a mark opens its step', at === 'F', at);

await p.getByRole('link', { name: 'Today', exact: true }).first().click();
const leave = p.getByText('Leave without saving?');
await leave.waitFor();
await key('Escape');
await leave.waitFor({ state: 'hidden' });
check('leaving asks first', p.url().endsWith('/roadmap/new?start=empty'), p.url());

// the bar: undo, walking it, and no saving without a name
await p.getByRole('button', { name: 'Add a stop', exact: true }).click();
await p.keyboard.type('Flight home');
await p.waitForTimeout(500);
const plane = p.getByRole('button', { name: /Open stop 5/ }).locator('.lucide-plane');
check('a ring gets the picture that goes with its name', (await plane.count()) === 1);
await p.getByRole('button', { name: 'Undo' }).click();
if ((await written()) !== 'D A E H') await p.getByRole('button', { name: 'Undo' }).click();
check('undo takes it back', (await written()) === 'D A E H', await written());
await p.getByRole('button', { name: 'Walk it' }).click();
await p.getByRole('heading', { name: 'D', exact: true }).waitFor();
await key('ArrowRight');
await p.getByRole('heading', { name: 'A', exact: true }).waitFor();
for (let i = 0; i < 3; i++) await p.getByRole('button', { name: /Next stop|To the end/ }).click();
check('walking it leads to the end', await p.getByText('You got there').isVisible());
await key('Escape');
check('and back to drawing', (await written()) === 'D A E H', await written());
await p.getByRole('button', { name: 'Save', exact: true }).click();
check(
	'without a name it asks for one',
	(await p.getByText('Give it a name, then save.').isVisible()) &&
		(await p.getByLabel('Name', { exact: true }).evaluate((e) => e === document.activeElement))
);
await p.keyboard.type('Alphabet');
await p.getByRole('button', { name: 'Save', exact: true }).click();
await p.waitForURL(/\/roadmap\/[0-9a-f-]{36}$/);
const road = new URL(p.url()).pathname;
/** a finished stop asks how to go on */
const moveOn = () => p.getByRole('button', { name: 'Move on without points' }).click();
await p.getByRole('checkbox', { name: 'D', exact: true }).click();
await moveOn();
await p.getByText('Anything at all').waitFor();
const link = await p.getByRole('link', { name: 'Read B' }).getAttribute('href');
check(
	'ticking a stop opens the next, with its page and link',
	link === 'https://example.com/b',
	link
);
check('and what is written above it', (await p.getByText('Day 1').count()) === 2);
await p.getByRole('checkbox', { name: 'B', exact: true }).click();
await p.waitForTimeout(400);
await p.getByRole('checkbox', { name: 'C', exact: true }).click();
await moveOn();
await p.getByRole('heading', { name: 'E', exact: true }).waitFor();
check('one of a choice is enough to finish a stop', true);

await go('/projects/alphabet?view=roadmap');
// copying: a step, a stop, the roadmap, the project
await p.context().grantPermissions(['clipboard-read', 'clipboard-write']);
const copied = async (/** @type {string} */ as) => {
	await p.getByRole('menuitem', { name: `As ${as}` }).click();
	await p.getByText(`Copied as ${as}`).last().waitFor();
	await p.waitForTimeout(200);
	return p.evaluate(() => navigator.clipboard.readText());
};
await p.getByRole('button', { name: 'More for F', exact: true }).click();
await p.getByRole('menuitem', { name: 'Copy' }).press('ArrowRight');
let text = await copied('Markdown');
check('a step is copied as Markdown', text === '- [ ] F\n  - [ ] G', text);
await p.getByRole('button', { name: 'More for E', exact: true }).click();
await p.getByRole('menuitem', { name: 'Copy' }).press('ArrowRight');
text = await copied('JSON');
check('a stop as JSON', /"title": "E"[^]*"title": "F"[^]*"title": "G"/.test(text), text);
await p.getByRole('button', { name: 'More for Alphabet' }).last().click();
await p.getByRole('menuitem', { name: 'Copy the roadmap' }).press('ArrowRight');
text = await copied('Markdown');
check(
	'the whole roadmap',
	text.startsWith('# Alphabet\n\n## D (done)') && text.includes('[Read B](https://example.com/b)'),
	text
);
await p.getByRole('button', { name: 'More for Alphabet' }).first().click();
await p.getByRole('menuitem', { name: 'Copy the project' }).press('ArrowRight');
text = await copied('JSON');
check(
	'the whole project',
	/^\{\n {2}"title": "Alphabet"[^]*"roadmap": \[[^]*"title": "H"/.test(text),
	text
);
await p.getByRole('checkbox', { name: 'G', exact: true }).click();
await moveOn();
await p.getByRole('heading', { name: 'H', exact: true }).waitFor();
await go(road);
check('the same road in both places', await p.getByText('4 of 5 done').isVisible());
await go(`${road}/edit`);
check('it opens again as it was drawn', (await written()) === 'D A E H', await written());
await go('/roadmap/new?start=paste');
await p.getByLabel('Your list').fill('Basics\n- Read it\n- https://example.com\nPractise');
await p.getByText('2 stops, 2 in them').waitFor();
await p.getByRole('button', { name: 'Draw the road' }).click();
await names.first().waitFor();
check('a pasted list is drawn', (await written()) === 'Basics Practise', await written());
// a project that was there first
const html = await (await p.context().request.get(`${B}/roadmap/new`)).text();
const post = (/** @type {string} */ u, /** @type {Record<string, string>} */ form) =>
	p.context().request.post(B + u, {
		form,
		headers: { origin: B, 'x-sveltekit-action': 'true', accept: 'application/json' }
	});
await post('/projects?/create', { title: 'Garden', kind: 'PROJECT' });
const id = /id:"([0-9a-f-]{36})",title:"Garden"/.exec(
	html + (await (await p.context().request.get(`${B}/roadmap/new`)).text())
)?.[1];
await post('/items?/capture', { text: '[] Week 1: Dig\n  Buy a spade', threadId: id ?? '' });
await post('/items?/capture', { text: '[] Rest a day' });
await go(`/roadmap/edit?project=${id}`);
check('its to-dos are drawn as stops', (await written()) === 'Dig', await written());
await p.getByRole('button', { name: 'Put on the road: Rest a day' }).click();
check('one more, from no project', (await written()) === 'Dig Rest a day', await written());
await p.getByRole('button', { name: 'Save', exact: true }).click();
await p.waitForURL(/\/roadmap\/[0-9a-f-]{36}$/);
await go(`/roadmap/edit?project=${id}`);
check(
	'editing the project’s roadmap opens the drawing',
	/\/roadmap\/[0-9a-f-]{36}\/edit$/.test(p.url()) && (await written()) === 'Dig Rest a day',
	p.url()
);
await go('/projects/garden?view=roadmap');
await p.getByRole('button', { name: 'Clear date' }).click();
await p.getByText('No day any more').waitFor();
await p.getByRole('button', { name: 'Plan this stop for a day' }).click();
await p.locator('[data-bits-day][data-today]:not([data-outside-month])').click();
await p.getByText('Planned').waitFor();
await go('/today');
check('a stop planned for today is on Today', (await p.getByText('Week 1: Dig').count()) > 0);
check('no page errors', !errors.length, errors.join('; '));
await browser.close();
process.exit(failed ? 1 : 0);
