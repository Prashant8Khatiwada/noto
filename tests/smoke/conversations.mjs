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
page.on(
	'console',
	(m) => m.type() === 'error' && check(`no console error: ${m.text()} ${m.location().url}`, false)
);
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
await page.waitForURL('**/import');
const chat = page.getByLabel('Conversation', { exact: true });
await chat.fill('You: how do I start?\nAI: with week one.');
await shot('conversations-paste');
await page.getByRole('button', { name: 'Copy prompt' }).click();
const copied = await page.evaluate(() => navigator.clipboard.readText());
check('the copied prompt holds the conversation', copied.includes('AI: with week one.'));
await page.getByLabel('Paste the answer here').fill('no json here');
await page.getByText('no plan to read').waitFor();
check('a wrong answer is explained', await page.getByText('no plan to read').isVisible());
await page.getByRole('button', { name: 'asks for it again' }).click();
check(
	'a message to ask again can be copied',
	(await page.evaluate(() => navigator.clipboard.readText())).includes('Send it again')
);

// ---- nearly JSON, as chat apps give it: curly quotes, commas, a name of its own, cut off
{
	const other = await ctx.newPage();
	await other.goto(`${B}/import`);
	await other.waitForLoadState('networkidle');
	await other.getByLabel('Conversation', { exact: true }).fill('You: hi\nAI: hello');
	await other.getByRole('button', { name: 'Copy prompt' }).click();
	await other
		.getByLabel('Paste the answer here')
		.fill(
			'Here you go:\n{ “title”: “Learn Go”, next_step: "Install it",\n "lines": [ // the plan\n {"type": "task", "text": "Read the "tour" first", "steps": ["a", "b",]},\n {"type": "todo", "text": "Write a sm'
		);
	await other.getByRole('heading', { name: 'Check before saving' }).waitFor();
	check(
		'a broken answer is read',
		await other.getByText('Read the "tour" first').first().isVisible()
	);
	check('and it says it was cut off', await other.getByText('stops in the middle').isVisible());
	await other.close();
}
await page
	.getByLabel('Paste the answer here')
	.fill('Sure:\n```json\n' + JSON.stringify(draft) + '\n```');
// the right answer opens by itself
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
await page.waitForURL('**/projects/ai-lab?view=roadmap');
await page.goto(`${B}/projects/ai-lab`);
await page.getByText('Which stack should I use').first().waitFor();
check('unticked lines are left out', (await page.getByText('Drop me').count()) === 0);
check('the original is linked', await page.getByText('conversation.txt').first().isVisible());
await shot('conversations-project');

// ---- long Markdown pasted on Today is a card that opens, before and after saving
await page.goto(`${B}/today`);
await page.waitForLoadState('networkidle');
{
	const box = page.getByRole('textbox', { name: 'Capture a note, to-do or question' });
	const cards = page.getByRole('list', { name: 'Pasted texts' }).getByRole('listitem');
	const popup = page.getByRole('dialog');
	/** @param {string} md */
	const paste = async (md) => {
		await page.evaluate((t) => navigator.clipboard.writeText(t), md);
		await box.click();
		await page.keyboard.press('ControlOrMeta+v');
	};
	// as copied out of a terminal: long lines are cut, the rows of a table too
	const table =
		'# Grid `API`\n\nOne call gives them FA eligibi\nlity of all students.\n\n' +
		'| Query | Notes |\n|---|---|\n| `id` | One plan each so no p\nrogram filter is needed. |\n| `status` | `nq` |';
	const long = `${table}\n\n## More\n\n${'- a **point**\n'.repeat(40)}`;
	/** @param {import('playwright').Locator} where */
	const whole = async (where) =>
		(await where.locator('table tr').count()) === 3 &&
		(await where.locator('td').nth(1).innerText()) ===
			'One plan each so no program filter is needed.';

	await paste(long);
	await cards.first().waitFor();
	check('long Markdown is a card, not text in the box', !(await box.innerText()).includes('Grid'));
	await shot('conversations-card');
	await page.getByRole('button', { name: 'Preview Grid API' }).click();
	await popup.waitFor();
	check(
		'its popup shows it formatted',
		(await whole(popup)) && (await popup.locator('strong').count()) === 40
	);
	await page.waitForTimeout(300);
	await page.screenshot({ path: `${out}/conversations-popup.png` });
	await page.keyboard.press('Escape');
	await popup.waitFor({ state: 'detached' });
	await page.getByRole('button', { name: 'Remove Grid API' }).click();
	check('it can be taken off', (await cards.count()) === 0);

	await paste(long);
	await page.getByRole('button', { name: 'Preview Grid API' }).click();
	await popup.getByRole('button', { name: 'Edit in the box' }).click();
	await popup.waitFor({ state: 'detached' });
	check('it can go in the box after all', (await cards.count()) === 0 && (await whole(box)));
	await page.keyboard.press('ControlOrMeta+a');
	await page.keyboard.press('Backspace');

	// a line and a long text: two notes, the text in one piece
	await paste(long);
	await box.click();
	await page.keyboard.type('See the grid');
	await page.keyboard.press('Enter');
	await page.getByText('Saved 2 items').waitFor();
	check('saving takes the card away', (await cards.count()) === 0);
	const saved = page.getByRole('main').getByRole('button', { name: 'Preview Grid API' });
	await saved.waitFor();
	check('the saved note is a card too', (await saved.count()) === 1);
	check('without its text in the list', (await page.locator('main table').count()) === 0);
	await shot('conversations-saved');
	await saved.click();
	check('which opens the same popup', await whole(popup));
	await page.keyboard.press('Escape');
	await popup.waitFor({ state: 'detached' });

	await paste(table);
	check('short Markdown still shows in the box, formatted', await whole(box));
	await box.locator('td').first().click();
	await page.keyboard.press('Enter');
	await page.keyboard.press('End');
	await page.keyboard.type(' Yes.');
	check(
		'a cell can be written in, and Enter goes to the next',
		(await box.locator('td').nth(1).innerText()).endsWith('Yes.')
	);
	await page.keyboard.press('ControlOrMeta+Enter');
	await page.locator('main li table').waitFor();
	check('and saves as a table', (await page.locator('main li table tr').count()) === 3);

	await paste('[] one thing\n'.repeat(30));
	check('a long list of to-dos stays to-dos', (await cards.count()) === 0);
	await page.keyboard.press('ControlOrMeta+a');
	await page.keyboard.press('Backspace');
}

// ---- a chat pasted on Today is recognised and carried over
await page.evaluate(() =>
	navigator.clipboard.writeText('You said:\nhelp\nChatGPT said:\n' + 'Start small. '.repeat(40))
);
await page.getByRole('textbox', { name: 'Capture a note, to-do or question' }).click();
await page.keyboard.press('ControlOrMeta+v');
await page.getByRole('button', { name: 'Make a plan of it' }).click();
await page.waitForURL('**/import');
check('a chat pasted on Today arrives here', (await chat.inputValue()).includes('Start small.'));

// ---- a plan: the answer pasted as the chat, a road before and after saving
const plan = {
	...draft,
	title: 'Garden',
	lines: ['Dig', 'Plant', 'Water'].map((t, i) => ({
		type: 'TODO',
		text: `Week ${i + 1}: ${t}`,
		day: '',
		steps: ['One']
	}))
};
await page.getByRole('button', { name: 'Clear' }).click();
await page.evaluate((t) => navigator.clipboard.writeText(t), JSON.stringify(plan));
await chat.click();
await page.keyboard.press('ControlOrMeta+v');
await page.getByRole('region', { name: 'The road' }).waitFor();
await page.getByRole('switch', { name: 'Make a roadmap' }).click();
await page.getByRole('region', { name: 'The road' }).waitFor({ state: 'detached' });
check('without a roadmap they stay plain to-dos', true);
await page.getByRole('switch', { name: 'Make a roadmap' }).click();
check('an answer pasted as the chat opens the check, with the road', true);
await page.getByRole('button', { name: 'Save 3 lines' }).click();
await page.waitForURL('**/projects/garden?view=roadmap');
const stop = page.getByRole('complementary', { name: 'This stop' });
await stop.getByRole('checkbox', { name: 'One' }).click();
await page.getByText('1 of 3 stops done').waitFor();
check('ticking a step moves the road along', true);
await shot('conversations-road');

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
await page.goto(`${B}/import`);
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
