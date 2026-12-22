// Drives the main flows in a real browser and saves screenshots.
//   pnpm exec node tests/smoke/browser.mjs [screenshot-dir]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const B = process.env.BASE ?? 'http://localhost:5173';
const out = process.argv[2] ?? 'test-results/smoke';
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const ctx = await browser.newContext({
	viewport: { width: 1280, height: 900 },
	timezoneId: 'Asia/Kathmandu'
});
const page = await ctx.newPage();
/** @type {string[]} */
const errors = [];
/** @type {string[]} */
const results = [];
const check = (name, cond) => results.push(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
page.on('console', (m) => {
	// a 400 is expected when we test an unknown #project
	if (m.type() === 'error' && !m.text().includes('400')) errors.push(`console: ${m.text()}`);
});
const shot = (name, fullPage = true) => page.screenshot({ path: `${out}/${name}.png`, fullPage });
const settle = () => page.waitForLoadState('networkidle');
const bar = page.getByRole('textbox', { name: 'Capture a note, to-do or question' });
// saved = the bar clears (toasts from earlier saves may still be on screen)
/** @param {string} text */
const capture = async (text) => {
	await bar.fill(text);
	await bar.press('Enter');
	await page.waitForFunction(() => !document.querySelector('textarea[name=text]')?.value);
	await settle();
};

// ---- sign up, example project
await page.goto(`${B}/register`);
await page.fill('input[name=name]', 'Prashant Demo');
await page.fill('input[name=email]', `smoke-${Date.now()}@example.com`);
await page.fill('input[name=password]', 'password123');
await page.click('button:has-text("Create account")');
await page.waitForURL('**/today');
await settle();
check('welcome card for a new account', await page.getByText('Welcome to Noto').isVisible());
await shot('01-welcome');

await page.click('button:has-text("Show me with an example project")');
await page.waitForURL('**/projects/**');
await settle();
check(
	'project page shows the checklist',
	await page.getByText('Documents for the address registration').isVisible()
);
await capture('Landlord replied: move-in on the 3rd');
check('capture on a project page stays there', page.url().includes('/projects/'));
await shot('02-project');

// ---- capture bar details
await page.goto(`${B}/today`);
await settle();
await page.keyboard.press('Meta+k');
check('⌘K focuses the bar', await bar.evaluate((el) => el === document.activeElement));
await page.keyboard.type('[] Pack the kitchen #exa');
await page.getByRole('listbox', { name: 'Projects' }).waitFor();
await page.keyboard.press('Enter');
check(
	'Enter picks the #project suggestion',
	(await bar.inputValue()).endsWith('#example-move-to-a-new-city ')
);
await page.keyboard.type('@fri');
for (const step of ['plates', 'glasses']) {
	await page.keyboard.press('Shift+Enter');
	await page.keyboard.press('Tab');
	await page.keyboard.type(step);
}
check(
	'preview shows to-do, project, day, steps',
	/to-do.*Example.*Fri.*2 steps/s.test(await page.locator('#capture-help').innerText())
);
await shot('03-preview', false);
await page.keyboard.press('Enter');
await page.waitForFunction(() => !document.querySelector('textarea[name=text]')?.value);
await settle();

await capture('? Is parking included in the rent');
await capture('Quick note with no project');
check(
	'today lists what was written',
	await page.getByText('Quick note with no project').isVisible()
);
await bar.fill('x #nosuchproject');
await bar.press('Enter');
await page.locator('#capture-help [role=alert]').waitFor();
check('unknown project: inline error, text kept', (await bar.inputValue()) === 'x #nosuchproject');
await bar.fill('');
await shot('04-today');

// ---- day navigation
await page.getByRole('link', { name: 'Next day' }).click();
await page.waitForURL(/day=/);
await settle();
check('next day page', await page.getByText('Tomorrow', { exact: true }).isVisible());
check(
	'bar says it adds to that day',
	(await bar.getAttribute('placeholder'))?.includes('Tomorrow')
);
await capture('Bring the spare keys');
check(
	'captured line lands on the viewed day',
	await page.getByText('Bring the spare keys').isVisible()
);
await shot('05-tomorrow');
await page.keyboard.press('Escape'); // leave the bar: arrows there move the cursor
await page.keyboard.press('Alt+ArrowLeft');
await page.waitForURL((u) => !u.search.includes('day='));
await settle();
check('Alt+← back to today', !(await page.getByText('Bring the spare keys').isVisible()));
await page.getByLabel('Go to a day').fill('2026-01-01');
await page.waitForURL(/day=2026-01-01/);
check('date picker jumps to a day', true);
await page.getByRole('navigation', { name: 'Days' }).getByRole('link', { name: 'Today' }).click();
await page.waitForURL((u) => !u.search.includes('day='));
await settle();

// ---- row menu: move a note into a project
const note = page.locator('li', { hasText: 'Quick note with no project' }).first();
await note.getByRole('button', { name: 'More actions' }).click();
await page.getByRole('menuitem', { name: 'Add to project' }).hover();
await page.getByRole('menuitem', { name: 'Example: Move to a new city' }).click();
await page.getByText('Moved to Example').waitFor();
await settle();
check(
	'note now shows its project',
	await note.getByRole('link', { name: 'Example: Move to a new city' }).isVisible()
);

// ---- open loops: tick a step, move to someday, answer with a note
await page.goto(`${B}/open-loops`);
await settle();
const visa = page.locator('li', { hasText: 'Documents for the address registration' }).first();
await visa.getByRole('button', { name: 'Tick passport' }).click();
await visa.getByText('1/3 steps').waitFor();
check('ticking a step updates progress', true);
const van = page.locator('li', { hasText: 'Book a moving van' }).first();
await van.getByRole('button', { name: 'More actions' }).click();
await page.getByRole('menuitem', { name: 'Someday' }).click();
await page.getByText('Moved to someday').waitFor();
await settle();
check(
	'moved to someday',
	await page.locator('section', { hasText: 'Someday' }).getByText('Book a moving van').isVisible()
);
const parking = page.locator('li', { hasText: 'Is parking included' }).first();
await parking.getByRole('button', { name: 'More actions' }).click();
await page.getByRole('menuitem', { name: 'Answered, with a note' }).click();
await parking.getByLabel('Outcome').fill('Yes, one space');
await parking.getByRole('button', { name: 'Answered', exact: true }).click();
await page.getByText('Is parking included').waitFor({ state: 'hidden' });
check('answered question leaves the open list', true);
await shot('06-open-loops');

// ---- dark and mobile
await page.emulateMedia({ colorScheme: 'dark' });
await page.goto(`${B}/today`);
await settle();
await shot('07-today-dark');
await page.emulateMedia({ colorScheme: 'light' });
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(`${B}/today`);
await settle();
await shot('08-today-mobile');

console.log(results.join('\n'));
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no page errors');
await browser.close();
process.exit(results.some((r) => r.startsWith('FAIL')) || errors.length ? 1 : 0);
