// Conversations in a real browser. The AI answer is faked: no provider is called.
//   pnpm exec node tests/smoke/conversations.mjs [screenshot-dir]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const B = process.env.BASE ?? 'http://localhost:5173';
const out = process.argv[2] ?? 'test-results/smoke';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: B });
const page = await ctx.newPage();
page.setDefaultTimeout(8000);
let failed = 0;
const check = (name, cond) => {
	console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
	if (!cond) failed++;
};
page.on('pageerror', (e) => check(`no page error: ${e.message}`, false));
page.on('console', (m) => m.type() === 'error' && check(`no console error: ${m.text()}`, false));
const shot = (name) => page.screenshot({ path: `${out}/${name}.png`, fullPage: true });

const draft = {
	title: 'AI Lab',
	description: 'Learn to build AI systems.',
	nextStep: 'Call a model API',
	lines: [
		{ type: 'TODO', text: 'Week 1: fundamentals', day: '2027-01-06', steps: ['Read', 'Build'] },
		{ type: 'TODO', text: 'Drop me', day: '', steps: [] },
		{ type: 'LOOP', text: 'Which stack: TypeScript or Python', day: '', steps: [] },
		{
			type: 'NOTE',
			text: '# What to avoid\n- Every new framework\n- Generic wrappers',
			day: '',
			steps: []
		}
	]
};

await page.goto(`${B}/register`);
await page.fill('input[name=name]', 'Conv Demo');
await page.fill('input[name=email]', `conv-ui-${Date.now()}@example.com`);
await page.fill('input[name=password]', 'password123');
await page.click('button:has-text("Create account")');
await page.waitForURL('**/today');
await page.waitForLoadState('networkidle');

// ---- by hand, without a key
await page.keyboard.press('g');
await page.keyboard.press('c');
await page.waitForURL('**/conversations');
const chat = page.getByLabel('Conversation', { exact: true });
await chat.fill('You: how do I start?\nAI: with week one.');
await shot('conversations-paste');
await page.getByRole('button', { name: 'Copy prompt' }).click();
const copied = await page.evaluate(() => navigator.clipboard.readText());
check('the copied prompt holds the conversation', copied.includes('AI: with week one.'));
await page.getByLabel('Paste the answer here').fill('no json here');
await page.getByRole('button', { name: 'Check the answer' }).click();
check('a wrong answer is explained', await page.getByText('not in the right format').isVisible());
await page
	.getByLabel('Paste the answer here')
	.fill('Sure:\n```json\n' + JSON.stringify(draft) + '\n```');
await page.getByRole('button', { name: 'Check the answer' }).click();
await page.getByRole('heading', { name: 'Check before saving' }).waitFor();
await shot('conversations-check');

// ---- change it, reload, save
await page.getByRole('checkbox', { name: 'Keep: Drop me' }).click();
await page.getByRole('button', { name: 'Edit: Which stack' }).click();
await page.getByLabel('Text', { exact: true }).fill('Which stack should I use');
await page.getByRole('button', { name: 'Done' }).click();
await page.reload();
await page.waitForLoadState('networkidle');
check('a refresh keeps the draft', await page.getByText('Which stack should I use').isVisible());
await page.getByRole('button', { name: 'Save 3 lines' }).click();
await page.waitForURL('**/projects/ai-lab');
await page.getByText('Which stack should I use').first().waitFor();
check('unticked lines are left out', (await page.getByText('Drop me').count()) === 0);
check('the original is linked', await page.getByText('conversation.txt').first().isVisible());
await shot('conversations-project');

// ---- automatic, with a (fake) key and a faked answer
await page.goto(`${B}/settings`);
await page.waitForLoadState('networkidle');
await page.evaluate(async () => {
	const body = new URLSearchParams({
		provider: 'ANTHROPIC',
		model: 'claude-opus-5-5',
		key: 'sk-ant-test-not-a-real-key'
	});
	await fetch('/settings?/saveAi', {
		method: 'POST',
		body,
		headers: { 'x-sveltekit-action': 'true' }
	});
});
let asked = '';
await page.route('**/ai/conversation', (r) => {
	asked = r.request().postData() ?? '';
	return r.fulfill({ json: { draft: { ...draft, lines: draft.lines.slice(3) } } });
});
await page.goto(`${B}/conversations`);
await page.waitForLoadState('networkidle');
await chat.fill('A chat');
await page.getByText('Something else').click();
const go = page.getByRole('button', { name: 'Go', exact: true });
check('a custom request is needed first', await go.isDisabled());
await page.getByLabel('What do you want from it?').fill('List the risks');
await go.click();
await page.getByRole('heading', { name: 'Check before saving' }).waitFor();
check('asks with the chosen option', asked.includes('"action":"custom","custom":"List the risks"'));
await page.getByRole('button', { name: 'Try another option' }).click();
check('the paste is still there', (await chat.inputValue()) === 'A chat');
await page.setViewportSize({ width: 390, height: 844 });
await shot('conversations-phone');
await browser.close();
process.exit(failed ? 1 : 0);
