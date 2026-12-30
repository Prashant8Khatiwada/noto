// Publishing on the page itself, then reading it without an account: tick, log in, add.
//   BASE=http://localhost:5173 node tests/smoke/road-reader.mjs
import { chromium } from 'playwright';

const B = process.env.BASE ?? 'http://localhost:5173';
let failed = 0;
const check = (name, good, got = '') => {
	console.log(`${good ? 'PASS' : 'FAIL'}  ${name}${good ? '' : `  (got: ${got})`}`);
	if (!good) failed++;
};
const browser = await chromium.launch();
/** @type {string[]} */
const errors = [];
const someone = async () => {
	const page = await (
		await browser.newContext({ viewport: { width: 1440, height: 900 } })
	).newPage();
	await page.addInitScript("try{localStorage.setItem('sketchroad:toured','1')}catch{}");
	page.setDefaultTimeout(8000);
	page.on('pageerror', (e) => errors.push(e.message));
	return page;
};
const register = async (
	/** @type {import('playwright').Page} */ page,
	/** @type {string} */ name
) => {
	await page.fill('input[name=name]', name);
	await page.fill('input[name=email]', `reader-${name}-${Date.now()}@example.com`);
	await page.fill('input[name=password]', 'password123');
	await page.click('button:has-text("Create account")');
};
const p = await someone();
const post = (/** @type {string} */ u, /** @type {Record<string, string>} */ form) =>
	p.context().request.post(B + u, {
		form,
		headers: { origin: B, 'x-sveltekit-action': 'true', accept: 'application/json' }
	});
await p.goto(`${B}/register`);
await p.waitForLoadState('networkidle');
await register(p, 'author');
await p.waitForURL('**/today');
const title = `Bakery ${Date.now()}`;
await post('/projects?/create', { title, kind: 'PROJECT' });
const html = await (await p.context().request.get(`${B}/roadmap/new`)).text();
const id = new RegExp(`id:"([0-9a-f-]{36})",title:"${title}"`).exec(html)?.[1] ?? '';
await post('/items?/capture', { text: '[] Ask around\n  Ask one\n  Ask two', threadId: id });
await post('/items?/capture', { text: '[] Open the door', threadId: id });
await post('/items?/capture', { text: '[] My secret', threadId: id });
await post('/items?/capture', { text: '# What an oven costs\nA lot', threadId: id });
await p.goto(`${B}/roadmap/edit?project=${id}`);
await p.waitForLoadState('networkidle');
await p.getByRole('button', { name: 'Save', exact: true }).click();
await p.waitForTimeout(1000);

await p.goto(`${B}/roadmap/publish?project=${id}`);
await p.waitForLoadState('networkidle');
await p.getByLabel('Your public name').fill('Mira');
await p.getByRole('textbox', { name: 'Introduction' }).click();
await p.keyboard.type('First line');
await p.keyboard.press('Enter');
await p.keyboard.type('Second line');
await p.getByRole('textbox', { name: 'About Ask around' }).click();
await p.keyboard.type('Before you buy');
await p.getByRole('button', { name: 'Hide My secret' }).click();
await p.getByRole('button', { name: 'Add a note' }).click();
await p.getByRole('menuitem', { name: 'What an oven costs' }).click();
await p.getByRole('link', { name: 'Today', exact: true }).first().click();
await p.getByText('Leave without saving?').waitFor();
await p.keyboard.press('Escape');
await p.getByText('Leave without saving?').waitFor({ state: 'hidden' });
check('leaving asks first', p.url().includes('/roadmap/publish'), p.url());
await p.getByRole('button', { name: 'Publish', exact: true }).click();
await p
	.getByRole('dialog')
	.or(p.getByRole('alertdialog'))
	.getByRole('button', { name: 'Publish', exact: true })
	.click();
const open = p.getByRole('link', { name: 'Open it' });
await open.waitFor();
const url = (await open.getAttribute('href')) ?? '';
check('published from the page itself', url.includes('/r/bakery-'), url);
await p.waitForTimeout(500);
check('nothing left to publish', !(await p.getByRole('button', { name: /^Publish/ }).count()));

const r = await someone();
await r.goto(url);
await r.waitForLoadState('networkidle');
const text = await r.locator('main').innerText();
check(
	'it reads as it was written',
	['Second line', 'Before you buy', 'What an oven costs'].every((w) => text.includes(w)) &&
		!text.includes('My secret'),
	text
);
await r.getByRole('checkbox', { name: 'Ask one' }).click();
await r.getByText('1 of 3 done').waitFor();
await r.reload();
await r.getByText('1 of 3 done').waitFor();
check('ticks are kept without an account', true);
await r.getByRole('checkbox', { name: 'Ask around' }).click();
await r.getByText('2 of 3 done').waitFor();
await r.getByRole('link', { name: 'Add to my roadmaps' }).click();
await r.waitForURL('**/login?next=*');
await r.getByRole('link', { name: 'Create an account' }).click();
await r.waitForURL('**/register?next=*');
await r.waitForLoadState('networkidle');
await register(r, 'reader');
await r.waitForURL('**/roadmap/add?from=*');
check('logging in leads to adding it', true);
await r.getByText('Keep the 2 things I ticked').waitFor();
await r.getByRole('button', { name: 'Add to my roadmaps' }).click();
await r.waitForURL(/\/roadmap\/[0-9a-f-]{36}$/);
await r
	.getByText(/2 of \d done/)
	.first()
	.waitFor();
check('it is theirs, with what they ticked', true);
check(
	'and says whose it was',
	await r.getByRole('link', { name: 'a roadmap by Mira' }).isVisible()
);
check('no page errors', !errors.length, errors.join('; '));
await browser.close();
process.exit(failed ? 1 : 0);
