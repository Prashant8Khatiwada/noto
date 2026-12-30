// Drawing a road on the front page and finding it again after signing up.
//   pnpm exec node tests/smoke/home.mjs
import { chromium } from 'playwright';

const B = process.env.BASE ?? 'http://localhost:5173';
const browser = await chromium.launch();
const ctx = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
// no tour in the way
await ctx.addInitScript("try{localStorage.setItem('sketchroad:toured','1')}catch{}");
const page = await ctx.newPage();
page.setDefaultTimeout(20_000);
let failed = 0;
/** @param {string} name @param {boolean} cond */
const check = (name, cond) => {
	console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
	if (!cond) failed++;
};
page.on('pageerror', (e) => check(`no page error: ${e.message}`, false));
const settle = () => page.waitForLoadState('networkidle');
const road = page.getByTestId('try-road');
const box = page.locator('main form input');
/** @param {string} text */
const write = async (text) => {
	await box.fill(text);
	await box.press('Enter');
};
/** @param {string} text */
const drawn = (text) =>
	road
		.getByText(text)
		.first()
		.waitFor()
		.then(
			() => true,
			() => false
		);

await page.goto(B);
await settle();
check('an example is there', await drawn('Run a half marathon'));
check('nothing to keep yet', !(await page.getByRole('link', { name: 'Keep this road' }).count()));
await write('Move to Lisbon');
check('where it leads', await drawn('Move to Lisbon'));
await write('Find a flat');
await page.evaluate(() =>
	navigator.clipboard.writeText('Sort the visa\n  - Passport photos\n  - Enough money?\nMove in')
);
await box.focus();
await page.keyboard.press('ControlOrMeta+v');
check('a pasted plan becomes stops', (await drawn('Sort the visa')) && (await drawn('Move in')));
await write('A mistake');
await drawn('A mistake');
await page.getByRole('button', { name: 'Take the last one back' }).click();
await road.getByText('A mistake').waitFor({ state: 'detached' });
await page.reload();
await settle();
check('still there after a reload', await drawn('Find a flat'));

await page.getByRole('link', { name: 'Keep this road' }).click();
await page.waitForURL('**/register**');
await settle();
await page.fill('input[name=name]', 'Home');
await page.fill('input[name=email]', `smoke-home-${Date.now()}@example.com`);
await page.fill('input[name=password]', 'password123');
await page.click('button:has-text("Create account")');
await page.waitForURL('**/roadmap/new?start=mine');
await settle();
await page.getByRole('button', { name: 'Save', exact: true }).click();
await page.waitForURL(/roadmap\/[0-9a-f-]{36}$/);
await settle();
const saved = await page.getByRole('main').innerText();
check(
	'saved as it was drawn',
	['Move to Lisbon', 'Find a flat', 'Sort the visa', 'Move in'].every((t) => saved.includes(t)) &&
		!saved.includes('A mistake')
);
check(
	'and gone from the tab',
	(await page.evaluate(() => sessionStorage.getItem('noto:tried-road'))) === null
);
await page.goto(`${B}/roadmap/new?start=mine`);
await settle();
check('nothing waiting: the usual start', await page.getByText('Anything at all').isVisible());

await browser.close();
process.exit(failed ? 1 : 0);
