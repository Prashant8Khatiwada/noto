// The quiz of a stop in a real browser: written by hand and brought back from a free chat, taken
// with a wrong try, locking what comes after, and never telling its answers before their time.
//   pnpm exec node tests/smoke/quiz.mjs [screenshot-dir]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const B = process.env.BASE ?? 'http://localhost:5173';
const out = process.argv[2] ?? 'test-results/quiz';
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
let failed = false;
/** @param {string} name @param {boolean} cond */
const check = (name, cond) => {
	console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
	failed ||= !cond;
};
/** @param {string} who */
const signUp = async (who) => {
	const ctx = await browser.newContext({
		viewport: { width: 1360, height: 900 },
		colorScheme: 'dark',
		permissions: ['clipboard-read', 'clipboard-write']
	});
	// nothing of a test goes to anybody else's site
	await ctx.route('https://chatgpt.com/**', (r) => r.fulfill({ body: 'a chat' }));
	const page = await ctx.newPage();
	page.setDefaultTimeout(12_000);
	page.on('pageerror', (e) => check(`no errors: ${e.message}`, false));
	await page.goto(`${B}/register`);
	await page.fill('input[name=name]', who);
	await page.fill('input[name=email]', `quiz-${who}-${Date.now()}@example.com`);
	await page.fill('input[name=password]', 'password123');
	await page.click('button:has-text("Create account")');
	await page.waitForURL('**/today');
	await page.locator('[data-guided-tour]').waitFor();
	await page.keyboard.press('Escape');
	return page;
};
/** @typedef {{id: string, got: boolean, answer: string | null}} Asked */
/** @param {import('playwright').APIResponse} res */
const answered = async (res) => {
	/** @type {unknown} */
	const json = await res.json();
	return /** @type {{right: boolean, question: Asked, questions: Asked[]}} */ (json);
};
const headers = { origin: B, 'x-sveltekit-action': 'true' };
const [page, other] = await Promise.all([signUp('Maya'), signUp('Tom')]);
/** @param {string} name */
const shot = async (name, p = page) => {
	await p.waitForTimeout(450);
	await p.screenshot({ path: `${out}/${name}.png` });
};
/** @param {import('playwright').Page} p @param {string} url @param {unknown} data */
const post = (p, url, data) => p.request.post(`${B}${url}`, { headers: { origin: B }, data });

try {
	// ---- writing it
	await page.goto(`${B}/roadmap/new?start=empty`);
	await page.waitForLoadState('networkidle');
	const stops = page.locator('textarea[data-stop]');
	await stops.first().fill('Python lists');
	for (const name of ['Async', 'Deploy it']) {
		await stops.last().press('Enter');
		await page.keyboard.type(name);
	}
	await page.getByLabel('Name', { exact: true }).fill('Learn Python');
	await stops.first().click();
	const quiz = page.getByRole('region', { name: 'Quiz' });
	const dialog = page.getByRole('dialog');
	await quiz.getByRole('button', { name: 'Pick the right answer' }).click();
	await quiz.getByLabel('Question 1', { exact: true }).fill('Which one can be changed?');
	await quiz.getByLabel('Answer 1', { exact: true }).fill('A tuple');
	await quiz.getByLabel('Answer 2', { exact: true }).fill('A list');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await page.getByText('Mark the right answer to').first().waitFor();
	check('without a right answer it says so', true);
	await quiz
		.getByRole('button', { name: /Which one can be changed/ })
		.or(quiz.getByLabel('Question 1', { exact: true }))
		.first()
		.click();
	await quiz.getByLabel('Answer 2 is right').check();
	await quiz.getByLabel('Why it’s right').fill('Lists are mutable.');
	await quiz.getByRole('button', { name: 'Answer in words' }).click();
	await quiz.getByLabel('Question 2', { exact: true }).fill('Why would you use a list?');
	await quiz.getByLabel('A good answer').fill('To keep things in order, SECRET-ANSWER.');
	await quiz.getByText('Must be answered').click();
	await quiz.scrollIntoViewIfNeeded();
	await shot('editor');

	// a save that's refused keeps the drawing
	await page.getByRole('group', { name: 'Put in this stop' }).getByText('Link').click();
	await page.getByLabel('Address').fill('not an address');
	await page.getByRole('textbox', { name: 'Link', exact: true }).fill('The docs');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await page.getByText('One of the links isn’t a web address').waitFor();
	check('a refused save keeps the drawing', (await stops.first().inputValue()) === 'Python lists');
	await page.getByLabel('Address').fill('https://example.com/lists');

	// ---- from a free chat
	await stops.nth(1).click();
	await quiz.getByRole('button', { name: 'Let AI write them' }).click();
	await shot('make');
	const popup = page.context().waitForEvent('page');
	await dialog.getByRole('button', { name: /Copy the prompt and open ChatGPT/ }).click();
	await (await popup).close();
	const prompt = await page.evaluate(() => navigator.clipboard.readText());
	check(
		'the prompt is about this stop',
		prompt.includes('Stop 2: Async') && prompt.includes('JSON')
	);
	check('and only this stop', !prompt.includes('Stop 1:'));
	await shot('bring-back');
	await page.evaluate(() =>
		navigator.clipboard.writeText(
			'Here you go!\n```json\n{"questions":[{"stop":2,"ask":"What does await do?","options":["Waits without blocking","Stops the program","Starts a thread"],"right":"Waits without blocking","answer":"Others can run meanwhile."}]}\n```'
		)
	);
	await dialog.getByRole('button', { name: 'Paste the answer' }).click();
	await quiz.getByText('What does await do?').waitFor();
	await dialog.waitFor({ state: 'detached' });
	check('one press brings the questions back', true);
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await page.waitForURL(/\/roadmap\/[0-9a-f-]{36}$/);
	await page.waitForLoadState('networkidle');
	const road = page.url();
	check('the road doesn’t carry the answers', !(await page.content()).includes('SECRET-ANSWER'));

	// ---- what's behind it is locked
	const side = page.getByRole('complementary', { name: 'This stop' });
	await page.getByRole('button', { name: /Async/ }).first().click();
	await side.getByText('First the quiz at “Python lists”').waitFor();
	check('the next stop waits', await side.getByRole('checkbox', { name: 'Async' }).isDisabled());
	await shot('locked');
	await side.getByRole('button', { name: 'Back to where I am' }).click();

	// ---- taking it
	await side.getByRole('checkbox', { name: 'Python lists' }).click();
	await dialog.getByRole('button', { name: /Answer 2 questions/ }).waitFor();
	await page.waitForTimeout(1300);
	await shot('moment');
	check(
		'and one can’t just move on',
		await dialog.getByRole('button', { name: 'Later' }).isVisible()
	);
	const asked = page.waitForResponse((r) => /\/quiz\/[0-9a-f-]{36}$/.test(r.url()));
	await dialog.getByRole('button', { name: /Answer 2 questions/ }).click();
	const first = await asked;
	const stop = first.url().split('/').at(-1) ?? '';
	const sent = await first.text();
	check('the answers aren’t sent along', !/SECRET-ANSWER|mutable/.test(sent));
	await dialog.getByRole('button', { name: 'A tuple' }).click();
	await dialog.getByText('Not that one. Try again.').waitFor();
	await shot('wrong');
	await dialog.getByRole('button', { name: 'A list' }).click();
	await dialog.getByText('Lists are mutable.').waitFor();
	await shot('right');
	await dialog.getByRole('button', { name: 'Go on' }).click();
	await dialog.getByLabel('Your answer').fill('To keep many things.');
	await dialog.getByRole('button', { name: 'Show the answer' }).click();
	await dialog.getByText('SECRET-ANSWER').waitFor();
	check('the author’s answer is shown afterwards', true);
	await shot('compare');
	await dialog.getByRole('button', { name: 'Not yet' }).click();
	await dialog.getByRole('button', { name: 'Compare again' }).click();
	check('“Not yet” comes round again', true);
	await dialog.getByRole('button', { name: 'I got it' }).click();
	await dialog.getByText('You got all of it').waitFor();
	await shot('done');
	await dialog.getByRole('button', { name: 'Go on' }).click();
	await page.getByRole('button', { name: /^Streak: .* 30 points/ }).waitFor();
	check('30 points for it', true);
	await side.getByRole('checkbox', { name: 'Async' }).waitFor();
	check('the next stop is open', await side.getByRole('checkbox', { name: 'Async' }).isEnabled());
	check(
		'and one can still write about it',
		await side.getByRole('link', { name: 'Write about it' }).isVisible()
	);
	await shot('after');

	// the questions stay when the road is changed
	await page.goto(`${road}/edit`);
	await page.waitForLoadState('networkidle');
	await stops.last().fill('Deploy it well');
	await page.getByRole('button', { name: 'Save', exact: true }).click();
	await page.waitForURL(road);
	await page.waitForLoadState('networkidle');

	// ---- somebody else, on the same road
	await page.request.post(`${road}?/invite`, { headers, form: {} });
	await page.reload();
	const token =
		/walk\/([\w-]{20,64})/.exec(await page.content())?.[1] ??
		/token:"([\w-]{20,64})"/.exec(await page.content())?.[1];
	await other.goto(`${B}/walk/${token}`);
	check(
		'it’s said before one comes along',
		await other.getByText('must be answered to').isVisible()
	);
	await other.getByRole('button', { name: 'Walk along' }).click();
	await other.waitForURL(/roadmap\/walk\//);
	await other.waitForLoadState('networkidle');
	const walk = other.url();
	check('a walker isn’t sent the answers', !/SECRET-ANSWER|mutable/.test(await other.content()));
	const theirs = other.getByRole('complementary', { name: 'This stop' });
	await other.getByRole('button', { name: /Async/ }).first().click();
	await theirs.getByText('First the quiz at “Python lists”').waitFor();
	check('has it to answer too', true);
	/** @param {import('playwright').Page} p */
	const quizOf = async (p) => answered(await p.request.get(`${B}/quiz/${stop}`));
	const q = await quizOf(other);
	const [a, b] = q.questions;
	const self = await post(other, `/quiz/${stop}`, { question: b.id, got: true });
	check('can’t say “got it” without an answer', self.status() === 404);
	const wrong = await answered(await post(other, `/quiz/${stop}`, { question: a.id, pick: 0 }));
	check('a wrong pick tells nothing', wrong.right === false && wrong.question.answer === null);
	const ticks = async () => {
		const at = /id:"([0-9a-f-]{36})",[^{}]*title:"Async"/.exec(await other.content())?.[1] ?? '';
		return other.request.post(`${walk}?/tick`, { headers, form: { node: at, on: '1' } });
	};
	check(
		'nor tick past it by hand',
		(await (await ticks()).text()).includes('quiz to answer first')
	);
	const mine = await quizOf(page);
	check(
		'what one did is one’s own',
		mine.questions[0].got && !(await quizOf(other)).questions[0].got
	);
	const stranger = await signUp('Nobody');
	check(
		'strangers get nothing',
		(await stranger.request.get(`${B}/quiz/${stop}`)).status() === 404
	);

	// ---- published: only how much is asked
	const publish = await page.getByRole('link', { name: 'Publish' }).getAttribute('href');
	await page.goto(`${B}${publish}`);
	await page.waitForLoadState('networkidle');
	check(
		'the author sees it on the page',
		await page.getByText('A quiz with 2 questions').isVisible()
	);
	await page.getByLabel(/name/i).first().fill('Maya');
	await page.getByRole('button', { name: 'Publish', exact: true }).click();
	await page.getByRole('alertdialog').getByRole('button', { name: 'Publish' }).click();
	await page.getByText('It’s public').first().waitFor();
	const slug = /\/r\/([\w-]+)/.exec(await page.content())?.[1];
	await other.goto(`${B}/r/${slug}`);
	check(
		'readers are told before they start',
		await other.getByText('2 stops have a quiz').isVisible()
	);
	check('but not the answers', !/SECRET-ANSWER|mutable|Which one can/.test(await other.content()));
	await shot('public', other);
	await other.goto(`${B}/roadmap/add?from=${slug}`);
	check('nor when adding it', !(await other.content()).includes('SECRET-ANSWER'));
	await other.waitForLoadState('networkidle');
	await other.locator('main form button[type=submit]').first().click();
	await other.waitForURL(/\/roadmap\/[0-9a-f-]{36}$/);
	check(
		'a copy has the quiz',
		await other.getByRole('button', { name: 'Answer the quiz' }).isVisible()
	);

	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto(`${road}/edit`);
	await page.waitForLoadState('networkidle');
	await quiz.scrollIntoViewIfNeeded();
	check(
		'fits a phone',
		await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)
	);
	await shot('phone-editor');
} catch (e) {
	await shot('failed');
	await shot('failed-other', other);
	check(/** @type {Error} */ (e).message.split('\n').slice(0, 5).join(' '), false);
}
await browser.close();
process.exit(failed ? 1 : 0);
