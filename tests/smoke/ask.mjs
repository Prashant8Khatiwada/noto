// Ask in a real browser, against the stand-in AI (see fake-ai.mjs).
//   pnpm exec node tests/smoke/ask.mjs [screenshot-dir]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const B = process.env.BASE ?? 'http://localhost:5173';
const out = process.argv[2] ?? 'test-results/smoke';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({
	viewport: { width: 1440, height: 900 },
	colorScheme: 'dark'
});
// no tour in the way
await ctx.addInitScript("try{localStorage.setItem('sketchroad:toured','1')}catch{}");
const page = await ctx.newPage();
page.setDefaultTimeout(10_000);
let failed = 0;
const check = (/** @type {string} */ name, /** @type {boolean} */ good) => {
	console.log(`${good ? 'PASS' : 'FAIL'}  ${name}`);
	if (!good) failed++;
};
const shot = (/** @type {string} */ name) => page.screenshot({ path: `${out}/${name}.png` });
const post = (/** @type {string} */ path, /** @type {Record<string, string>} */ fields) =>
	page.evaluate(async ([p, f]) => {
		await fetch(/** @type {string} */ (p), {
			method: 'POST',
			body: new URLSearchParams(/** @type {Record<string, string>} */ (f)),
			headers: { 'x-sveltekit-action': 'true' }
		});
	}, /** @type {const} */ ([path, fields]));

await page.goto(`${B}/register`);
await page.waitForLoadState('networkidle');
await page.fill('input[name=name]', 'Ask UI');
await page.fill('input[name=email]', `ask-ui-${Date.now()}@example.com`);
await page.fill('input[name=password]', 'password123');
await page.click('button:has-text("Create account")');
await page.waitForURL('**/today');
await page.waitForLoadState('networkidle');
await post('/items?/capture', { text: 'The deposit for the river flat is two months' });

await page.goto(`${B}/knowledge`);
await page.getByRole('link', { name: 'Ask', exact: true }).click();
await page.getByText('Connect your AI first').waitFor();
await shot('ask-no-key');
await post('/settings?/saveAi', {
	provider: 'ANTHROPIC',
	model: 'claude-opus-5-6',
	key: 'sk-ant-test-not-a-real-key'
});
await page.goto(`${B}/knowledge?q=deposit`);
await page.getByRole('link', { name: 'Ask it as a question' }).click();
const box = page.getByLabel('Your question');
await box.waitFor();
await page.waitForFunction(() => document.querySelector('textarea')?.value === 'deposit');
check('a search can be asked instead', true);
await page.waitForLoadState('networkidle');
await shot('ask-start');

await box.fill('What is the deposit?');
await page.keyboard.press('Enter');
await page.getByText('From your notes').waitFor();
await page.waitForURL('**/knowledge/ask?c=*');
check(
	'the answer names its source',
	await page.getByRole('link', { name: /river flat/ }).isVisible()
);
check(
	'the box is empty and has the cursor',
	await box.evaluate(
		(e) => e === document.activeElement && !(/** @type {HTMLTextAreaElement} */ (e).value)
	)
);
await shot('ask-answer');
const first = page.url();

await box.fill('Something slow');
await page.keyboard.press('Enter');
await page.getByText('word5 ').waitFor();
await page.getByRole('button', { name: 'Stop' }).click();
await page.getByText('Stopped here.').waitFor();
await page.waitForTimeout(500);
await page.reload();
await page.waitForLoadState('networkidle');
await page.getByText('Stopped here.').waitFor();
check('a stopped answer is still there after a refresh', page.url() === first);

await box.fill('badkey');
await page.keyboard.press('Enter');
await page.getByText('rejected this API key').waitFor();
check('after an error the question is back in the box', (await box.inputValue()) === 'badkey');
await box.fill('');

await page.getByRole('button', { name: 'Save as note' }).first().click();
const dialog = page.getByRole('dialog');
check(
	'saving fills in a note',
	(await dialog.getByLabel('Title').inputValue()) === 'What is the deposit?'
);
await dialog.getByRole('button', { name: 'Save note' }).click();
await page.getByText('Note added').waitFor();
check('the chat stays while the page refreshes', await page.getByText('Stopped here.').isVisible());

await page.getByRole('button', { name: 'Make a project or to-dos of this chat' }).click();
await page.waitForURL('**/import');
check(
	'the chat is carried over',
	(await page.getByLabel('Conversation', { exact: true }).inputValue()).startsWith(
		'You: What is the deposit?'
	)
);

await page.goto(first);
await page.waitForLoadState('networkidle');
await page.getByRole('link', { name: 'New chat' }).click();
await page.getByText('Earlier chats').waitFor();
check(
	'a new chat starts empty, the old one is listed',
	await page.getByRole('link', { name: /What is the deposit/ }).isVisible()
);
await shot('ask-again');
await page.getByRole('link', { name: /What is the deposit/ }).click();
await page.getByRole('button', { name: 'Delete chat' }).click();
await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
await page.getByText('Chat deleted').waitFor();
check('deleted', (await page.getByText('Earlier chats').count()) === 0);
await page.setViewportSize({ width: 390, height: 844 });
await box.fill('What is the deposit?');
await page.keyboard.press('Enter');
await page.getByText('From your notes').waitFor();
check(
	'fits a phone',
	await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
);
await shot('ask-phone');
await browser.close();
process.exit(failed ? 1 : 0);
