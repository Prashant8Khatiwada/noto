/* eslint-disable @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-member-access -- plain JavaScript */
// Saying yes to ChatGPT in a real browser: what curl can't tell is what the browser sends
// along with the form. BASE=http://localhost:5173 node tests/smoke/connect.mjs
import { chromium } from 'playwright';

const B = process.env.BASE ?? 'http://localhost:5173';
const back = 'https://chatgpt.com/connector_platform_oauth_redirect';
let failed = 0;
/** @param {string} what @param {boolean} good @param {unknown} [got] */
const check = (what, good, got = '') => {
	console.log(good ? `PASS  ${what}` : `FAIL  ${what}  (got: ${String(got)})`);
	if (!good) failed++;
};

const app = await (
	await fetch(`${B}/oauth/register`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ client_name: 'ChatGPT', redirect_uris: [back] })
	})
).json();
const ask = `${B}/oauth/authorize?response_type=code&client_id=${app.client_id}&redirect_uri=${encodeURIComponent(back)}&code_challenge=${'a'.repeat(43)}&code_challenge_method=S256&state=x`;

// the real ChatGPT is never reached
const browser = await chromium.launch({
	args: ['--host-resolver-rules=MAP chatgpt.com 127.0.0.1:9']
});
for (const javaScriptEnabled of [true, false]) {
	const how = javaScriptEnabled ? 'with JavaScript' : 'without JavaScript';
	const ctx = await browser.newContext({ javaScriptEnabled });
	// no tour in the way
	await ctx.addInitScript("try{localStorage.setItem('sketchroad:toured','1')}catch{}");
	const page = await ctx.newPage();
	let went = '';
	page.on('request', (r) => {
		if (r.url().startsWith('https://chatgpt.com/')) went = r.url();
	});
	await page.goto(ask, { waitUntil: 'networkidle' });
	check(`signed out: to the login page, ${how}`, page.url().includes('/login?next='), page.url());
	await page.getByRole('link', { name: 'Create an account' }).click();
	await page.waitForURL('**/register**');
	await page.waitForLoadState('networkidle');
	await page.locator('[name=name]').fill('Connect');
	await page.locator('[name=email]').fill(`connect-browser-${String(Date.now())}@example.com`);
	await page.locator('[name=password]').fill('password123');
	await page.keyboard.press('Enter');
	const yes = page.getByRole('button', { name: 'Connect', exact: true });
	await yes.waitFor({ timeout: 15000 }).catch(() => {});
	check('a new account comes back to the question', await yes.isVisible(), page.url());
	await yes.click();
	for (let i = 0; i < 50 && !went; i++) await new Promise((r) => setTimeout(r, 100));
	check(
		'yes leads back with a code',
		/[?&]code=code_[^&]+&state=x&iss=/.test(went),
		went || page.url()
	);
	await ctx.close();
}
await browser.close();
process.exit(failed ? 1 : 0);
