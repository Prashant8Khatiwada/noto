// Deleting a project in a real browser: choosing what stays, and the log of it.
//   BASE=http://localhost:5173 node tests/smoke/activity.mjs
import { chromium } from 'playwright';

const B = process.env.BASE ?? 'http://localhost:5173';
const SHOTS = process.env.SHOTS;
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
const shot = async (name) => {
	if (SHOTS) await p.waitForTimeout(400);
	if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png` });
};
/** @type {(path: string, form: Record<string, string>) => Promise<unknown>} */
const post = (path, form) =>
	p.request.post(B + path, {
		form,
		headers: { origin: B, 'x-sveltekit-action': 'true', accept: 'application/json' }
	});

await go('/register');
await p.fill('input[name=name]', 'Log Reader');
await p.fill('input[name=email]', `activity-${Date.now()}@example.com`);
await p.fill('input[name=password]', 'password123');
await p.click('button:has-text("Create account")');
await p.waitForURL('**/today');

/**
 * A project with a road of two stops.
 * @param {string} title
 */
async function make(title) {
	/** @type {(level: number, title: string) => object} */
	const line = (level, title) => ({ level, title, note: '' });
	await post('/roadmap/new?/save', {
		data: JSON.stringify({
			title,
			description: '',
			threadId: '',
			version: '',
			seen: [],
			lines: [line(0, 'Learn the tools'), line(1, 'Install them'), line(0, 'Build something')]
		})
	});
	await go(`/projects/${title.toLowerCase()}`);
}
await make('Pottery');
const box = p.getByRole('textbox', { name: 'Capture a note, to-do or question' });
for (const text of [
	'Clay needs a week to dry',
	'The studio is closed on Mondays',
	'[] Buy glaze'
]) {
	await box.click();
	await p.keyboard.type(text);
	// saved before the next one is typed
	const saved = p.waitForResponse((r) => r.url().includes('/items?/capture'));
	await p.keyboard.press('Meta+Enter');
	await saved;
	await p.waitForLoadState('networkidle');
	await p.getByRole('main').getByText(text.replace('[] ', '')).first().waitFor();
}

const dialog = p.getByRole('alertdialog');
const openDialog = async () => {
	await p.getByRole('button', { name: 'More for Pottery' }).first().click();
	await p.getByRole('menuitem', { name: /Delete/ }).click();
	await dialog.waitFor();
};
await openDialog();
const keep = dialog.getByRole('checkbox');
await keep.first().waitFor();
check('everything in it is listed, and ticked', (await keep.count()) === 3, await keep.count());
check(
	'nothing is lost by default',
	await keep.evaluateAll((l) => l.every((x) => x.getAttribute('aria-checked') === 'true'))
);
await shot('1-delete');
await dialog.getByRole('button', { name: 'Keep nothing' }).click();
await dialog.getByRole('button', { name: 'Delete everything' }).waitFor();
check('keeping nothing says so', true);
await shot('2-nothing');
await dialog.getByRole('button', { name: 'Cancel' }).click();
await dialog.waitFor({ state: 'detached' });
check('Cancel deletes nothing', p.url().endsWith('/projects/pottery'));

await openDialog();
await keep.first().waitFor();
check(
	'it starts from everything again',
	await keep.evaluateAll((l) => l.every((x) => x.getAttribute('aria-checked') === 'true'))
);
await dialog.getByText('2 notes').click();
await dialog.getByRole('button', { name: 'Delete project' }).click();
await p.waitForURL('**/roadmap/*');
await p.getByText('Its roadmap is under Roadmap').waitFor();
check('the roadmap stays', await p.getByRole('heading', { name: 'Pottery' }).isVisible());
await p.waitForLoadState('networkidle');
await shot('3-kept');
await p.getByRole('button', { name: 'More for Pottery' }).click();
await p.getByRole('menuitem', { name: 'Make it a project again' }).waitFor();
check(
	'its menu fits a road without a project',
	!(await p.getByRole('menuitem', { name: 'Open the project' }).count())
);
await shot('4-menu');
await p.getByRole('menuitem', { name: 'Activity' }).click();
await p.waitForURL('**/activity?project=*');
await p.getByText('Deleted the project').waitFor();
check(
	'its own activity',
	await p.getByText('Kept the roadmap and 1 to-do or question').isVisible()
);
await shot('5-its-activity');
await go('/open-loops');
check('the to-do is still there', await p.getByText('Buy glaze').first().isVisible());
await go('/roadmap');
check('listed under Roadmap', await p.getByText('Pottery').first().isVisible());
await p.getByRole('complementary').getByRole('link', { name: 'Activity' }).click();
await p.waitForURL('**/activity');
await p.getByText('Clay needs a week to dry').waitFor();
check('the log remembers a deleted note', true);
await shot('6-activity');
await p.getByRole('button', { name: 'everything' }).click();
await p
	.getByRole('menuitem', { name: 'Notes' })
	.or(p.getByRole('option', { name: 'Notes' }))
	.first()
	.click();
await p.waitForURL('**/activity?what=note');
await p.getByText('Drew the roadmap').waitFor({ state: 'detached' });
check('filtered by kind', true);

await go('/roadmap');
await p
	.getByRole('link', { name: /Pottery/ })
	.first()
	.click();
await p.waitForURL('**/roadmap/*');
await p.waitForLoadState('networkidle');
await p.getByRole('button', { name: 'More for Pottery' }).click();
await p.getByRole('menuitem', { name: 'Make it a project again' }).click();
await p.waitForURL('**/projects/pottery');
check('and a project again', true);

await p.setViewportSize({ width: 390, height: 844 });
await go('/activity');
const wide = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
check('fits a phone', !wide);
await shot('7-phone');
await go('/projects/pottery');
await openDialog();
await dialog.getByRole('checkbox').first().waitFor();
await shot('8-delete-phone');
check('no errors on the page', !errors.length, errors.join(' | '));
await browser.close();
process.exit(failed ? 1 : 0);
