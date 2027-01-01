// Videos: a link becomes a card with its picture, and plays in the reader.
// What the video sites would answer is made up here, so it doesn't depend on them.
//   pnpm exec node tests/smoke/video.mjs [screenshot-dir]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const B = process.env.BASE ?? 'http://localhost:5173';
const out = process.argv[2] ?? 'test-results/video';
mkdirSync(out, { recursive: true });
const YT = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=90';
const FILE = 'https://media.example.com/first%20lesson.webm';

const browser = await chromium.launch();
let failed = false;
/** @param {string} name @param {boolean} cond */
const check = (name, cond) => {
	console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
	failed ||= !cond;
};
const context = await browser.newContext({
	viewport: { width: 1280, height: 860 },
	colorScheme: 'dark'
});
const page = await context.newPage();
page.setDefaultTimeout(15_000);
page.on('pageerror', (e) => check(`no errors: ${e.message}`, false));
await context.route('**/frame/video?*', (r) =>
	r.fulfill({
		json: {
			about: {
				title: 'How roads are drawn',
				picture: 'https://i.ytimg.com/vi/x/hq.jpg',
				seconds: 754
			}
		}
	})
);
await context.route('https://i.ytimg.com/**', (r) =>
	r.fulfill({
		contentType: 'image/svg+xml',
		body: '<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><rect width="480" height="360" fill="#37a"/></svg>'
	})
);
await context.route('https://www.youtube-nocookie.com/**', (r) =>
	r.fulfill({ contentType: 'text/html', body: '<body style="background:#246">the player</body>' })
);
await context.route('https://media.example.com/**', (r) => r.fulfill({ status: 404, body: '' }));

try {
	await page.goto(`${B}/register`);
	await page.fill('input[name=name]', 'Viewer');
	await page.fill('input[name=email]', `video-${Date.now()}@example.com`);
	await page.fill('input[name=password]', 'password123');
	await page.click('button:has-text("Create account")');
	await page.waitForURL('**/today');
	await page.locator('[data-guided-tour]').waitFor();
	await page.keyboard.press('Escape');

	const main = page.getByRole('main');
	const box = main.locator('form:has(input[name=text])').first().getByRole('textbox');
	await box.click();
	await box.pressSequentially(YT);
	await box.press('Shift+Enter');
	await box.pressSequentially('Watch it before the next step');
	await box.press('Enter');
	const card = main.locator('a[data-video]');
	await card.getByText('How roads are drawn').waitFor();
	check(
		'the card has its title, site and length',
		await card.getByText('YouTube · 12:34').isVisible()
	);
	check('and its picture', await card.locator('img').isVisible());
	check(
		'the words under it are in the same note',
		(await main
			.getByRole('listitem')
			.filter({ has: page.locator('a[data-video]') })
			.getByText('Watch it before the next step')
			.count()) === 1
	);
	await page.waitForTimeout(300);
	await page.screenshot({ path: `${out}/card.png` });

	const reader = page.locator('[data-reader]');
	const player = reader.locator('[data-player] iframe');
	await card.click();
	await player.waitFor();
	const src = (await player.getAttribute('src')) ?? '';
	check(
		'a click plays it here, from where the link says',
		/youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/.test(src) && src.includes('start=90')
	);
	check('the reader has its title', await reader.getByText('How roads are drawn').isVisible());
	check(
		'there is a way to its site, and no reading time',
		(await reader.getByRole('link', { name: 'Watch on YouTube' }).isVisible()) &&
			(await page.locator('[data-begin], [data-clock]').count()) === 0
	);
	await page.screenshot({ path: `${out}/player.png` });
	await page.keyboard.press('Escape');
	await reader.waitFor({ state: 'detached' });
	check('Esc closes it, and it stops', (await page.locator('iframe').count()) === 0);

	await page.setViewportSize({ width: 390, height: 800 });
	await card.click();
	await player.waitFor();
	await page.waitForTimeout(300);
	check('phone: nothing sticks out', await reader.evaluate((e) => e.scrollWidth <= e.clientWidth));
	await page.screenshot({ path: `${out}/phone.png` });
	await page.keyboard.press('Escape');
	await reader.waitFor({ state: 'detached' });
	await page.setViewportSize({ width: 1280, height: 860 });

	await box.click();
	await box.pressSequentially(`See [the lesson](${FILE}) after lunch`);
	await box.press('Enter');
	const link = main.locator('a[data-video]', { hasText: 'the lesson' });
	await link.waitFor();
	check('in a sentence it stays a link', (await link.locator('img').count()) === 0);
	await link.click();
	await reader.getByText('This video can’t be played here').waitFor();
	check('a file that is gone says so', true);
	await page.keyboard.press('Escape');
	await reader.waitFor({ state: 'detached' });

	// a step of a road that is a link to a video
	await page.goto(`${B}/roadmap/new?start=learn`);
	await page.waitForLoadState('networkidle');
	await page.locator('[data-stop]').first().fill('Start here');
	await page.getByRole('button', { name: 'Link', exact: true }).click();
	const part = page.locator('[data-part]').last();
	await part.locator('[data-title]').fill('The first lesson');
	await part.locator('[data-url]').fill(YT);
	await page.getByRole('textbox', { name: /name/i }).first().fill('Learn roads');
	await page.getByRole('button', { name: /^Save/ }).first().click();
	await page.waitForURL(/\/(roadmap|projects)\/(?!new)/);
	await page.getByRole('button', { name: 'Watch here' }).first().click();
	await player.waitFor();
	check('a step can be watched here', await reader.getByText('The first lesson').isVisible());
	await page.keyboard.press('Escape');
	await reader.waitFor({ state: 'detached' });
	await page.screenshot({ path: `${out}/road.png` });
} catch (e) {
	await page.screenshot({ path: `${out}/failed.png` });
	check(String(e).split('\n').slice(0, 4).join(' '), false);
}
await browser.close();
process.exit(failed ? 1 : 0);
