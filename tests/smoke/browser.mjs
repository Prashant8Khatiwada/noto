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
// no tour in the way
await ctx.addInitScript("try{localStorage.setItem('sketchroad:toured','1')}catch{}");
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
// the writing box on Today / a project page (sticky notes have their own)
const bar = page
	.getByRole('main')
	.getByRole('textbox', { name: 'Capture a note, to-do or question' });
// saved = the bar clears (toasts from earlier saves may still be on screen)
// what the bar will save (the editor's text, in its hidden field)
const barText = () => page.getByRole('main').locator('input[name=text]').first().inputValue();
/** @param {string} text */
const capture = async (text) => {
	await bar.fill(text);
	await bar.press('Enter');
	await page.waitForFunction(() => !document.querySelector('input[name=text]')?.value);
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
check('welcome card for a new account', await page.getByText('Welcome to Sketchroad').isVisible());
await shot('01-welcome');

await page.click('button:has-text("Show me with an example project")');
await page.waitForURL('**/projects/**');
await settle();
check(
	'project page shows the checklist',
	await page.getByText('Documents for the address registration').first().isVisible()
);
await capture('Landlord replied: move-in on the 3rd');
check('capture on a project page stays there', page.url().includes('/projects/'));
await shot('02-project');

// ---- sticky notes: top right, ⌘J from anywhere
await page.goto(`${B}/open-loops`);
await settle();
check('no writing box on Open loops', (await bar.count()) === 0);
await page.keyboard.press('Meta+j');
const sticky = page.getByRole('complementary', { name: 'Sticky notes' });
await sticky.waitFor();
const stickyBox = sticky.getByRole('textbox', { name: 'New sticky note' });
await page.waitForTimeout(300);
check(
	'⌘J opens sticky notes, cursor in a blank one',
	await stickyBox.evaluate((el) => el === document.activeElement)
);
await sticky.getByRole('button', { name: 'Pink paper' }).click();
await stickyBox.fill('Call the bank about the new card');
await stickyBox.press('Enter');
await page.keyboard.type('before friday');
await page.waitForTimeout(700); // it saves by itself here, mid-note
await page.keyboard.type(' at noon');
check(
	'Enter is a new line, and a save takes nothing away',
	(await stickyBox.innerText()).replace(/\n+/g, '|') ===
		'Call the bank about the new card|before friday at noon'
);
await page.keyboard.press('Meta+Enter');
// a saved note has a time; the blank one it was written on doesn't
const bank = page
	.locator('article', { hasText: 'Call the bank about the' })
	.filter({ has: page.locator('time') });
await bank.waitFor();
check('new sticky note keeps its colour', (await bank.getAttribute('data-paper')) === 'pink');
await shot('03a-sticky-notes', false);
const paperHeight = (await bank.boundingBox()).height;
await bank.getByText('Call the bank').click();
const editBox = bank.getByRole('textbox', { name: 'Edit sticky note' });
await editBox.waitFor();
check(
	'opening a note to write moves nothing',
	Math.abs((await bank.boundingBox()).height - paperHeight) < 5
);
await editBox.press('Meta+ArrowDown');
await page.keyboard.type(' today');
await page.getByRole('heading', { level: 1 }).click();
await bank.getByText('at noon today').waitFor();
await editBox.waitFor({ state: 'detached' });
check('click a note to write on it; clicking away saves', true);
check('the page works beside the notes', await sticky.isVisible());

// a list on a note can be ticked without opening it
await stickyBox.click();
await page.keyboard.type('[passport');
await page.keyboard.press('Meta+Enter');
const box = sticky.getByRole('checkbox', { name: 'passport' });
await box.click();
await page.waitForTimeout(400);
await page.reload();
await settle();
check('a box on a note ticks, and stays ticked', await box.isChecked());

// drag it out by the paper itself: it sticks to the page, on other pages too, board put away
const at = await bank.boundingBox();
await page.mouse.move(at.x + 80, at.y + 70);
await page.mouse.down();
await page.mouse.move(at.x - 200, at.y + 40, { steps: 5 });
await page.mouse.move(at.x - 300, at.y + 60, { steps: 5 });
await page.mouse.up();
await page.keyboard.press('Escape');
await sticky.waitFor({ state: 'hidden' });
await page.goto(`${B}/decisions`);
await settle();
const moved = await bank.boundingBox();
// a few px of play: it is a little crooked
check('a dragged note stays where it was put', Math.abs(moved.x - (at.x - 380)) < 12);
// it lies above popups, and can be written on there without closing them
await page.getByRole('button', { name: 'Record a decision' }).first().click();
await page.getByRole('dialog').waitFor();
await bank.getByText('Call the bank').click();
await editBox.waitFor();
await page.waitForFunction(() =>
	document.activeElement?.matches('[aria-label="Edit sticky note"]')
);
await page.keyboard.press('Meta+ArrowDown');
await page.keyboard.type('!');
await page.keyboard.press('Escape');
await editBox.waitFor({ state: 'detached' });
check(
	'writing on a note leaves the popup under it open',
	await page.getByRole('dialog').isVisible()
);
await page.keyboard.press('Escape');
await page.getByRole('dialog').waitFor({ state: 'hidden' });
await bank.hover();
await bank.getByRole('button', { name: 'Put back' }).click();
await bank.waitFor({ state: 'detached' });

await page.getByRole('button', { name: 'Sticky notes', exact: true }).click();
await bank.waitFor();
check('button at the top right opens it too', true);
await bank.hover();
await bank.getByRole('button', { name: 'Note actions' }).click();
await page.getByRole('menuitem', { name: 'Add to project' }).press('ArrowRight');
await page.getByRole('menuitem', { name: 'Example: Move to a new city' }).click();
await page.getByText('Added to Example').waitFor();
await bank.waitFor({ state: 'detached' });
check('filed note leaves the sticky notes', true);
await sticky.getByRole('button', { name: 'Close sticky notes' }).click();
await sticky.waitFor({ state: 'hidden' });

// ---- writing box details (on Today)
await page.goto(`${B}/today`);
await settle();
// the marks under the box: a hover says how, a click puts it in
const marks = page.getByRole('main').getByRole('group', { name: 'Marks' });
await marks.getByRole('button', { name: /tag/ }).hover();
await page.getByText('a tagged note is also kept under Reference').first().waitFor();
check('hovering a mark says how to use it', true);
await bar.fill('Good course');
await marks.getByRole('button', { name: /tag/ }).click();
await page.keyboard.type('resources');
check('clicking a mark types it', (await barText()) === 'Good course +resources');
await bar.fill('');
await bar.click();
await page.keyboard.type('[] Pack the kitchen #exa');
await page.getByRole('listbox', { name: 'Projects' }).waitFor();
await page.keyboard.press('Enter');
check(
	'Enter picks the #project suggestion',
	(await barText()).endsWith('#example-move-to-a-new-city')
);
await page.keyboard.type('@fri');
for (const step of ['plates', 'glasses']) {
	await page.keyboard.press('Shift+Enter');
	await page.keyboard.press('Tab');
	await page.keyboard.type(step);
}
check(
	'preview shows to-do, project, day, steps',
	// on a Friday it's the next one, with its date
	/to-do.*Example.*(Fri|Today|Tomorrow|[A-Z][a-z]{2} \d).*2 steps/s.test(
		await page.locator(`[id="${await bar.getAttribute('aria-describedby')}"]`).innerText()
	)
);
await shot('03-preview', false);
await page.keyboard.press('Enter');
await page.waitForFunction(() => !document.querySelector('input[name=text]')?.value);
await settle();

await capture('? Is parking included in the rent');
await capture('Quick note with no project');
check(
	'today lists what was written',
	await page
		.getByText('Quick note with no project')
		.waitFor({ timeout: 5000 })
		.then(
			() => true,
			() => false
		)
);
await bar.fill('x #nosuchproject');
await bar.press('Enter');
await page.getByRole('main').getByRole('alert').waitFor();
check('unknown project: inline error, text kept', (await barText()) === 'x #nosuchproject');
await bar.fill('');
await shot('04-today');

// ---- day navigation
await page.getByRole('link', { name: 'Next day' }).click();
await page.waitForURL(/day=/);
await settle();
check('next day page', await page.getByText('Tomorrow', { exact: true }).first().isVisible());
check(
	'bar says it adds to that day',
	(await bar.locator('[data-placeholder]').first().getAttribute('data-placeholder'))?.includes(
		'Tomorrow'
	)
);
await capture('Bring the spare keys');
await page.getByText('Bring the spare keys').waitFor();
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
await page.getByRole('button', { name: 'Go to a day' }).click();
const cal = page.getByRole('dialog');
await cal.locator('[data-bits-day]:not([data-outside-month])', { hasText: /^1$/ }).first().click();
await page.waitForURL(/day=\d{4}-\d{2}-01/);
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
await visa.waitFor();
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
await parking.getByRole('button', { name: 'Answer this question' }).click();
check(
	'clicking a question asks for its answer, and an empty one cannot be saved',
	await parking.getByRole('button', { name: 'Save answer' }).isDisabled()
);
await shot('06a-answer', false);
await parking.getByLabel('Answer', { exact: true }).fill('Yes, one space');
await parking.getByRole('button', { name: 'Save answer' }).click();
await page.getByText('Is parking included').waitFor({ state: 'hidden' });
check('answered question leaves the open list', true);
await shot('06-open-loops');

// ---- project timeline: reply, promote a note, answer a question with a decision
await page.goto(`${B}/projects/example-move-to-a-new-city`);
await settle();
const viewed = page.locator('li', { hasText: 'Viewed 3 flats' }).first();
await viewed.getByRole('button', { name: 'More actions' }).click();
await page.getByRole('menuitem', { name: 'Reply' }).click();
await viewed.getByLabel('Reply').fill('Second viewing booked for Saturday');
await viewed.getByRole('button', { name: 'Reply', exact: true }).click();
await page.getByText('Reply added').waitFor();
await settle();
check(
	'reply shows under its line',
	await viewed.getByText('Second viewing booked for Saturday').first().isVisible()
);

const remote = page.locator('li', { hasText: 'Does my contract allow remote work' }).first();
await remote.getByRole('button', { name: 'More actions' }).click();
await page.getByRole('menuitem', { name: 'Answer with a decision' }).click();
const dialog = page.getByRole('dialog');
await dialog.getByLabel('What did you decide?').fill('Work from the office for the first month');
await dialog.getByLabel('Why?').fill('The contract says remote work starts after probation');
await dialog.getByText('Book a moving van').waitFor();
check(
	'dialog pre-ticks the question it answers',
	await dialog.getByRole('checkbox', { name: /remote work/ }).isChecked()
);
check(
	'other open loops listed, unticked',
	!(await dialog.getByRole('checkbox', { name: /Book a moving van/ }).isChecked())
);
await shot('09-decision-dialog', false);
await dialog.getByRole('button', { name: 'Record decision' }).click();
await page.getByText('Closed 1 open loop').waitFor();
await settle();
check(
	'timeline shows the decision and what it settled',
	await page
		.getByText('Settled: Does my contract allow remote work in the first month?')
		.first()
		.isVisible()
);

await page.getByRole('link', { name: 'Oldest first' }).click();
await page.waitForURL(/order=desc/);
await settle();
check('order toggle', await page.getByRole('link', { name: 'Newest first' }).isVisible());
await shot('10-timeline-newest-first');
await page.goto(`${B}/projects/example-move-to-a-new-city`);
await settle();
await shot('11-timeline');

// ---- Reference: add a note with a tag, read it, change it
const reference = page.getByRole('region', { name: /^Reference/ });
await reference.getByRole('button', { name: 'Add' }).click();
const noteForm = page.getByRole('dialog');
await noteForm.getByLabel('Title').fill('Useful sites');
await noteForm.getByLabel('Tags').fill('resources');
await noteForm.getByRole('textbox', { name: 'Text' }).fill('Compare rents first');
await shot('11a-new-note', false);
await noteForm.getByRole('button', { name: 'Save note' }).click();
await noteForm.waitFor({ state: 'hidden' });
await settle();
check('the tag is a group', await reference.getByRole('button', { name: 'resources' }).isVisible());
await reference.getByRole('button', { name: 'Useful sites' }).click();
await noteForm.getByText('Compare rents first').waitFor();
await noteForm.getByRole('button', { name: 'Edit' }).click();
check(
	'tags are filled in',
	await noteForm.getByRole('button', { name: 'Remove tag resources' }).isVisible()
);
await noteForm.getByLabel('Title').fill('Rental sites');
await noteForm.getByRole('button', { name: 'Save note' }).click();
await noteForm.waitFor({ state: 'hidden' });
await reference.getByRole('button', { name: 'Rental sites' }).waitFor();
check('an edited note shows its new title', true);
await shot('11b-reference');

// ---- the project's tabs: each thing on its own, full width
const views = page.getByRole('navigation', { name: 'Project views' });
await views.getByRole('link', { name: /^Reference/ }).click();
await page.waitForURL(/view=reference/);
await page.getByRole('button', { name: /^Rental sites/ }).click();
await noteForm.getByText('Compare rents first').waitFor();
await page.keyboard.press('Escape');
await noteForm.waitFor({ state: 'hidden' });
check('Reference tab opens a note', true);
await shot('11c-reference-tab');
await views.getByRole('link', { name: /^Open loops/ }).click();
await page.getByRole('region', { name: /^To-dos/ }).waitFor();
check('Open loops tab: questions and to-dos apart', true);
await views.getByRole('link', { name: /^Decisions/ }).click();
await page.waitForURL(/view=decisions/);
check('Decisions tab', await page.getByRole('list', { name: 'Decisions' }).isVisible());
await shot('11d-decisions-tab');

// ---- Knowledge searches everything
await page.goto(`${B}/knowledge`);
await settle();
await page.getByRole('searchbox', { name: 'Search' }).fill('remote');
await page.getByRole('searchbox', { name: 'Search' }).press('Enter');
await page.waitForURL(/q=remote/);
await settle();
check(
	'search finds the question',
	await page.getByRole('heading', { name: /To-dos and questions/ }).isVisible()
);
check(
	'search finds the decision',
	await page.getByRole('heading', { name: /Decisions/ }).isVisible()
);
check('matches are highlighted', (await page.locator('mark').count()) > 0);
await shot('12-knowledge-search');

// ---- rename a project (its address follows), then put it back
await page.goto(`${B}/projects/example-move-to-a-new-city`);
await settle();
await page
	.getByRole('main')
	.getByRole('button', { name: /^More for / })
	.first()
	.click();
await page.getByRole('menuitem', { name: /Rename/ }).click();
await page.getByRole('dialog').getByLabel('Name').fill('Example: Move to Lisbon');
await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
await page.waitForURL(/example-move-to-lisbon/);
await settle();
check(
	'rename moves the page',
	await page.getByRole('heading', { name: 'Example: Move to Lisbon' }).isVisible()
);
await page
	.getByRole('main')
	.getByRole('button', { name: /^More for / })
	.first()
	.click();
await page.getByRole('menuitem', { name: /Rename/ }).click();
await page.getByRole('dialog').getByLabel('Name').fill('Example: Move to a new city');
await page.getByRole('dialog').getByRole('button', { name: 'Save', exact: true }).click();
await page.waitForURL(/example-move-to-a-new-city/);
await settle();

// ---- focusing the writing box must not move the page
await page.goto(`${B}/today`);
await settle();
const boxForm = page.getByRole('main').locator('form:has(input[name=text])').first();
const before = await boxForm.boundingBox();
await bar.focus();
await page.waitForTimeout(250);
const after = await boxForm.boundingBox();
check('focus does not change the box size', before?.height === after?.height);
await page.locator('h1').click();

// ---- the editor: / commands, headings and code stay one note, @ dates
await page.goto(`${B}/today`);
await settle();
await bar.click();
await bar.pressSequentially('/head');
await page.getByRole('listbox', { name: 'Commands' }).waitFor();
check(
	'/ opens the command menu',
	await page.getByRole('option', { name: /Heading 1/ }).isVisible()
);
await page.keyboard.press('Enter');
await bar.pressSequentially('Trip plan');
await page.keyboard.press('Enter'); // under a heading, Enter adds a line
await bar.pressSequentially('- book hotel');
await page.keyboard.press('Enter'); // continues the list
await bar.pressSequentially('pack');
check('lists continue on Enter', (await barText()) === '# Trip plan\n- book hotel\n- pack');
check(
	'heading and list show formatted while typing',
	(await bar.locator('h1').isVisible()) && (await bar.locator('ul li').count()) === 2
);
await shot('29-editor-formatting', false);
await page.keyboard.press('Control+Enter');
await page.getByRole('main').getByRole('heading', { name: 'Trip plan' }).waitFor();
check(
	'a heading note is saved as one formatted note',
	await page.getByRole('main').getByText('book hotel').isVisible()
);
await bar.click();
await bar.pressSequentially('/code');
await page.keyboard.press('Enter');
await bar.pressSequentially('npm run build');
await page.keyboard.press('Enter'); // inside the code block: a new line, not save
await bar.pressSequentially('#not-a-tag');
await page.keyboard.press('Control+Enter');
await page.getByRole('main').getByText('npm run build').waitFor();
check(
	'code block saved whole',
	await page.getByRole('main').locator('pre', { hasText: '#not-a-tag' }).isVisible()
);
await bar.click();
await bar.pressSequentially('Call mum @to');
check(
	'@ offers dates',
	await page.getByRole('listbox', { name: 'Dates' }).getByText('Tomorrow').isVisible()
);
await page.keyboard.press('Escape');
await bar.fill('');
await shot('20-editor');

// ---- ⌘K palette, shortcuts, recent
await page.goto(`${B}/today`);
await settle();
await page.keyboard.press('Meta+k');
const palette = page.getByRole('dialog', { name: 'Command palette' });
await palette.locator('input:focus').waitFor();
await page.keyboard.type('move to');
await palette
	.getByRole('option', { name: /Example: Move to a new city/ })
	.first()
	.waitFor();
await page.waitForTimeout(200);
await shot('21-palette', false);
await palette
	.getByRole('option', { name: /Example: Move to a new city/ })
	.first()
	.click();
await page.waitForURL(/projects\/example-move/);
check('palette opens a project', true);
await settle();
await page.keyboard.press('Meta+k');
// opened again right after closing, the box must still take the cursor
await palette.locator('input:focus').waitFor();
await page.keyboard.type('compare rents');
await palette.getByRole('option', { name: /Rental sites/ }).waitFor();
await page.waitForTimeout(200);
await shot('21b-palette-search', false);
await page.keyboard.press('Enter');
await page.getByRole('dialog', { name: 'Rental sites' }).waitFor();
check('⌘K finds text in a note, Enter opens it', true);
await page.keyboard.press('Escape');
await page.getByRole('dialog').first().waitFor({ state: 'detached' });
await page.keyboard.press('Meta+k');
await palette.locator('input:focus').waitFor();
await page.keyboard.type('/tour');
await palette.getByRole('option', { name: /Show me around/ }).waitFor();
await page.waitForTimeout(400);
await shot('21c-palette-tour', false);
await page.keyboard.press('Enter');
const guidedTour = page.locator('[data-tours]');
await guidedTour.waitFor();
check('/tour in the search lists the tours', true);
await page.keyboard.press('Escape');
await guidedTour.waitFor({ state: 'detached' });
await palette.waitFor({ state: 'detached' });
await page.keyboard.press('g');
await page.keyboard.press('d');
await page.waitForURL(/\/decisions/);
check('g then d goes to Decisions', true);
await page.keyboard.press('Meta+k');
await palette.waitFor();
check(
	'recent shows the project',
	await palette
		.getByRole('group', { name: 'Recent' })
		.getByText('Example: Move to a new city')
		.isVisible()
);
await page.keyboard.press('Escape');
await palette.waitFor({ state: 'detached' });
await page.keyboard.press('?');
await page.waitForTimeout(200);
check(
	'? lists shortcuts',
	await page.getByRole('dialog', { name: 'Keyboard shortcuts' }).isVisible()
);
await page.keyboard.press('Escape');

// ---- attach an image: it uploads and shows in the line
await page.goto(`${B}/today`);
await settle();
const png = Buffer.from(
	'iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAIAAACQkWg2AAAAGklEQVR4nGNgGAWjYBSMglEwCkbBKBgFgwkAAAQQAAH3B8xhAAAAAElFTkSuQmCC',
	'base64'
);
await page
	.getByRole('main')
	.locator('form:has(input[name=text]) input[type=file]')
	.first()
	.setInputFiles({ name: 'floor-plan.png', mimeType: 'image/png', buffer: png });
for (let i = 0; i < 50 && !(await barText()).includes('![floor-plan.png](/files/'); i++)
	await page.waitForTimeout(100);
await bar.press('End');
await bar.pressSequentially('Floor plan');
await bar.press('Enter');
await page.getByRole('main').getByRole('img', { name: 'floor-plan.png' }).waitFor();
check('attached image shows in the line', true);
// the box empties once the line is saved; typing before that would be wiped
for (let i = 0; i < 50 && (await barText()); i++) await page.waitForTimeout(100);

// ---- "[" at the start of a line becomes a to-do box
await bar.fill('');
await bar.press('[');
await bar.pressSequentially('] Call mom'); // a "]" typed out of habit is dropped
check('[ becomes a to-do box', (await barText()) === '[ ] Call mom');
check('the box shows as a checkbox', await bar.locator('li.task-item').isVisible());
await shot('28-editor-todo', false);
await bar.fill('');

// ---- ``` makes a code block; brackets close themselves, Enter indents
await bar.press('Backspace');
await bar.pressSequentially('```if (a) {');
await bar.press('Enter');
await bar.pressSequentially('x');
check('``` opens a code block', await bar.locator('pre').isVisible());
check(
	'code: brackets close, Enter indents between braces',
	(await barText()) === '```\nif (a) {\n  x\n}\n```'
);
await shot('30-editor-code', false);
await bar.fill('');

// ---- +tags become chips that open Knowledge filtered by that tag
await bar.fill('[] Renew insurance +money');
await bar.press('Enter');
await page.getByRole('main').getByRole('link', { name: '+money' }).first().click();
await page.waitForURL('**/knowledge?tag=money');
await page.getByText('Renew insurance').first().waitFor();
check('tag chip opens Knowledge filtered', true);
await settle();
const nameField = page.locator('input[name=name]');
for (let i = 0; i < 3 && !(await nameField.isVisible()); i++) {
	await page.getByRole('button', { name: 'Save search' }).click();
	await nameField.waitFor({ timeout: 2000 }).catch(() => {});
}
await page.getByRole('button', { name: 'Save', exact: true }).click();
await page
	.getByRole('link', { name: /^\+money$/ })
	.first()
	.waitFor();
await settle();
check('filter kept after saving', page.url().includes('tag=money'));
await shot('22-knowledge-tags');

// ---- account page
await page.goto(`${B}/account`);
await page.getByText('This device').waitFor();
check('account page lists this device', true);
await settle();
await shot('23-account');
check(
	'nothing to save until something changed',
	(await page.getByRole('button', { name: 'Save changes' }).count()) === 0
);
await page.getByLabel('Name', { exact: true }).fill('Someone Else');
await page.getByRole('button', { name: 'Save changes' }).click();
await page.getByText('Profile saved').waitFor();
await page.getByRole('button', { name: 'Change password' }).click();
check('the password form opens in place', await page.getByLabel('Repeat new password').isVisible());

// ---- share a project by link; the link opens read only for anyone
await page.goto(`${B}/projects/example-move-to-a-new-city`);
await settle();
await page.getByRole('button', { name: /^Share/ }).click();
await page.getByRole('button', { name: 'Create link' }).click();
const linkBox = page.getByRole('textbox', { name: 'Share link' });
await linkBox.waitFor();
await shot('24-share-dialog', false);
const shareUrl = await linkBox.inputValue();
await page.keyboard.press('Escape');
const anon = await browser.newContext();
const anonPage = await anon.newPage();
await anonPage.goto(shareUrl);
await anonPage.getByText('read only').first().waitFor();
check('share link opens for someone signed out', true);
await anonPage.screenshot({ path: `${out}/25-shared-page.png`, fullPage: true });
await anon.close();
await page.getByRole('button', { name: /^Share/ }).click();
await page.getByRole('button', { name: 'Turn off' }).click();
await page.getByRole('button', { name: 'Create link' }).waitFor();
await page.keyboard.press('Escape');

// ---- projects list: new project from a template, cards with a menu
await page.goto(`${B}/projects`);
await settle();
await page.getByRole('button', { name: 'New project' }).first().click();
await page.getByRole('dialog').getByLabel('Name').fill('Weekend trip');
await page.getByText('Planning a trip').click();
await shot('26-new-project', false);
await page.getByRole('dialog').getByRole('button', { name: 'Create project' }).click();
await page.waitForURL('**/projects/weekend-trip');
await page.getByText('Pick the dates').first().waitFor();
check('new project from a template', true);
await page.goto(`${B}/projects`);
await settle();
await shot('27-projects');
await page.getByRole('button', { name: 'More for Weekend trip' }).click();
await page.getByRole('menuitem', { name: 'Archive' }).click();
await page.getByRole('link', { name: 'Weekend trip' }).waitFor({ state: 'detached' });
check('archive from the card menu', true);
await page.goto(`${B}/projects?archived=1`);
await settle();
await page.getByRole('button', { name: 'More for Weekend trip' }).click();
await page.getByRole('menuitem', { name: /Delete/ }).click();
await page.getByRole('alertdialog').getByRole('button', { name: 'Delete project' }).click();
await page.getByText('Nothing archived').waitFor();
check('delete from the card menu', true);

// ---- pin a project: it shows in the sidebar
await page.goto(`${B}/projects/example-move-to-a-new-city`);
await settle();
await page
	.getByRole('main')
	.getByRole('button', { name: /^More for / })
	.first()
	.click();
await page.getByRole('menuitem', { name: 'Pin to sidebar' }).click();
await page.getByRole('navigation', { name: 'Pinned' }).getByText('Example: Move').waitFor();
check('pinned project in the sidebar', true);
await page
	.getByRole('main')
	.getByRole('button', { name: /^More for / })
	.first()
	.click();
await page.getByRole('menuitem', { name: 'Unpin' }).click();
await page.getByRole('navigation', { name: 'Pinned' }).waitFor({ state: 'detached' });

// ---- deleting offers Undo; without it the line is gone for good
await page.goto(`${B}/today`);
await settle();
await capture('A line to delete');
const doomed = () => page.getByRole('main').locator('li', { hasText: 'A line to delete' });
await doomed().first().getByRole('button', { name: 'More actions' }).click();
await page.getByRole('menuitem', { name: 'Delete' }).click();
check('deleted line hides at once', (await doomed().count()) === 0);
await page.getByRole('button', { name: 'Undo' }).click();
check('Undo brings it back', await doomed().first().isVisible());
await doomed().first().getByRole('button', { name: 'More actions' }).click();
await page.getByRole('menuitem', { name: 'Delete' }).click();
await page.waitForTimeout(6000);
await page.reload();
await settle();
check('without Undo it is deleted', (await doomed().count()) === 0);

// ---- confirmations use the shared dialog
await page.goto(`${B}/projects/example-move-to-a-new-city`);
await settle();
await page
	.getByRole('main')
	.getByRole('button', { name: /^More for / })
	.first()
	.click();
await page.getByRole('menuitem', { name: /Delete/ }).click();
const ask = page.getByRole('alertdialog', { name: /^Delete “Example/ });
await ask.waitFor();
await page.waitForTimeout(300);
await shot('18-confirm', false);
await ask.getByRole('button', { name: 'Cancel' }).click();
check('cancel keeps the project', page.url().includes('example-move-to-a-new-city'));
await page.keyboard.press('Escape');

// ---- AI with your own key (endpoints mocked: no provider is ever called)
await page.goto(`${B}/settings?section=ai`);
await page.waitForLoadState('networkidle');
{
	// the list of models closes once one is chosen, and opens again when asked
	const model = page.locator('input[name=model]');
	const list = page.getByRole('listbox');
	await model.click();
	await list.getByRole('option').nth(1).click();
	await page.waitForTimeout(300);
	check('choosing a model closes the list', !(await list.isVisible()));
	await model.click();
	await list.waitFor();
	await page.keyboard.press('ArrowDown');
	await page.keyboard.press('Enter');
	await page.waitForTimeout(300);
	check(
		'so does Enter on one',
		!(await list.isVisible()) && page.url().endsWith('/settings?section=ai')
	);
	await model.click();
	await page.getByRole('heading', { name: 'AI assistant' }).click();
	await page.waitForTimeout(300);
	check('and a click elsewhere', !(await list.isVisible()));
}
await settle();
check('AI is off by default', !(await page.getByText('key ending').isVisible()));
await page.getByLabel('API key').fill('sk-ant-browser-test-key-WXYZ');
await page
	.getByRole('region', { name: 'Connect a provider' })
	.getByRole('button', { name: 'Save', exact: true })
	.click();
await page.getByText('AI settings saved').waitFor();
await settle();
await page.getByText('key ending WXYZ').waitFor();
check('settings show only the last 4', true);
check('the key is not in the page', !(await page.content()).includes('browser-test-key'));
await shot('16-settings-ai');

await page.route('**/ai/capture', (r) => r.fulfill({ json: { text: '[] Buy milk @tomorrow' } }));
await page.route('**/ai/steps', (r) =>
	r.fulfill({ json: { steps: ['Utility bill', 'Bank statement'] } })
);
await page.route('**/ai/summary', (r) =>
	r.fulfill({
		json: {
			lines: [
				'You chose the flat near the office.',
				'Still open: the moving van and the address registration documents.',
				'Next: email the landlord to confirm the move-in date.'
			]
		}
	})
);

await page.goto(`${B}/today`);
await settle();
await bar.fill('buy milk tmrw');
await page.getByRole('button', { name: 'Tidy up with AI' }).click();
await page.getByText('Tidied up').waitFor();
check('AI rewrites the line for review, not saved', (await barText()) === '[] Buy milk @tomorrow');
await bar.fill('');

await page.goto(`${B}/projects/example-move-to-a-new-city`);
await settle();
await page.getByRole('button', { name: 'Where was I?' }).click();
await page.getByText('You chose the flat near the office.').waitFor();
check('"Where was I?" shows a summary', true);
const docs = page
	.getByRole('main')
	.locator('li', { hasText: 'Documents for the address registration' })
	.first();
await docs.getByRole('button', { name: 'More actions' }).click();
await page.getByRole('menuitem', { name: 'Suggest steps' }).click();
await docs.getByText('Suggested steps').waitFor();
check('suggested steps are offered, not added', await docs.getByLabel('Utility bill').isChecked());
await shot('17-project-ai');
await docs.getByRole('button', { name: 'Dismiss' }).click();

// ---- settings: one topic at a time; saving keeps you on it
await page.goto(`${B}/settings`);
await settle();
/** @param {string} name */
const setting = (name) => page.getByRole('main').getByRole('listitem').filter({ hasText: name });
check('the list says AI is on', await setting('AI assistant').getByText('Anthropic').isVisible());
await page.getByRole('main').getByRole('link', { name: 'Reminders' }).click();
await page.getByRole('switch', { name: 'Email me a daily digest' }).click();
await page.getByRole('button', { name: 'Save changes' }).click();
await page.getByText('Reminders saved').waitFor();
check('reminders save on their own page', page.url().includes('section=reminders'));
await page.reload();
await settle();
check(
	'the switch is still on after a reload',
	await page.getByRole('switch', { name: 'Email me a daily digest' }).isChecked()
);
await shot('16b-settings-reminders');
const side = page.getByRole('complementary');
check(
	'one way to the settings in the sidebar',
	(await side.locator('a[href="/settings"]').count()) === 1 &&
		!(await side.locator('[aria-haspopup=menu]').count())
);
await side.getByRole('link', { name: 'Settings' }).click();
await setting('Reminders').getByText('Every day at').waitFor();
check('the list says when', true);
await page.getByLabel('Light or dark', { exact: true }).click();
await page.getByRole('option', { name: 'Dark', exact: true }).click();
await page.locator('html.dark').waitFor();
check('light or dark is chosen on the spot', true);
await page.getByLabel('Light or dark', { exact: true }).click();
await page.getByRole('option', { name: 'Same as my device' }).click();
await page.locator('html:not(.dark)').waitFor();
await shot('16c-settings');

// ---- filters: a menu that says what is chosen
await page.goto(`${B}/open-loops`);
await settle();
await page.getByRole('button', { name: 'Show: Open' }).click();
await page.getByRole('menuitem', { name: /^Done/ }).click();
await page.waitForURL(/show=DONE/);
await page.getByRole('button', { name: 'Show: Done' }).waitFor();
check('filter menu narrows the list', true);
await page.getByRole('button', { name: 'Project: Every project' }).click();
await page.getByRole('menuitem', { name: 'No project' }).click();
await page.waitForURL(/show=DONE.*project=none/);
check('open loops filter by project, keeping the other choice', true);

await page.goto(`${B}/settings?section=ai`);
await settle();
await page.getByRole('button', { name: 'Remove key' }).click();
await page.getByRole('button', { name: 'Remove', exact: true }).click();
await page.getByText('Key removed').waitFor();
await page.unrouteAll();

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
await page.goto(`${B}/projects/example-move-to-a-new-city`);
await settle();
await shot('13-timeline-mobile');
await page.goto(`${B}/knowledge?q=landlord`);
await settle();
await shot('14-knowledge-mobile');
await page.getByRole('button', { name: 'Sticky notes', exact: true }).click();
await sticky.waitFor();
await page.waitForTimeout(300);
await shot('15-sticky-mobile', false);
await page.keyboard.press('Escape');
await page.goto(`${B}/decisions`);
await settle();
await page.getByRole('button', { name: 'Record a decision' }).click();
await page.waitForTimeout(400);
check(
	'the decision buttons are in view on a phone',
	await page
		.getByRole('button', { name: 'Record decision' })
		.evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight)
);
await shot('19-dialog-mobile', false);

console.log(results.join('\n'));
console.log(errors.length ? `ERRORS:\n${errors.join('\n')}` : 'no page errors');
await browser.close();
process.exit(results.some((r) => r.startsWith('FAIL')) || errors.length ? 1 : 0);
