// A PDF and the words with it: one note, a card with its first page, and its pages in the reader.
//   pnpm exec node tests/smoke/pdf.mjs [screenshot-dir]
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const B = process.env.BASE ?? 'http://localhost:5173';
const out = process.argv[2] ?? 'test-results/pdf';
mkdirSync(out, { recursive: true });

/** Two pages with a link on the first, written by hand. */
function makePdf() {
	const stream = (/** @type {string} */ s) => `<< /Length ${s.length} >>\nstream\n${s}\nendstream`;
	const pageOf = (/** @type {number} */ content, more = '') =>
		`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents ${content} 0 R /Resources << /Font << /F 7 0 R >> >> ${more} >>`;
	const parts = [
		'<< /Type /Catalog /Pages 2 0 R >>',
		'<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>',
		pageOf(
			5,
			'/Annots [<< /Type /Annot /Subtype /Link /Rect [60 640 300 670] /Border [0 0 0] /A << /S /URI /URI (https://example.com/course) >> >>]'
		),
		pageOf(6),
		stream('BT /F 30 Tf 60 740 Td (The whole guide) Tj 0 -90 Td /F 18 Tf (Open the course) Tj ET'),
		stream('BT /F 30 Tf 60 740 Td (Second page) Tj ET'),
		'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'
	];
	let pdf = '%PDF-1.4\n';
	const at = parts.map((p, i) => {
		const from = pdf.length;
		pdf += `${i + 1} 0 obj\n${p}\nendobj\n`;
		return from;
	});
	const xref = pdf.length;
	pdf += `xref\n0 ${parts.length + 1}\n0000000000 65535 f \n`;
	pdf += at.map((a) => `${String(a).padStart(10, '0')} 00000 n \n`).join('');
	pdf += `trailer << /Size ${parts.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
	return Buffer.from(pdf);
}

const browser = await chromium.launch();
let failed = false;
/** @param {string} name @param {boolean} cond */
const check = (name, cond) => {
	console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`);
	failed ||= !cond;
};
const page = await (
	await browser.newContext({ viewport: { width: 1280, height: 860 }, colorScheme: 'dark' })
).newPage();
page.setDefaultTimeout(15_000);
page.on('pageerror', (e) => check(`no errors: ${e.message}`, false));
try {
	await page.goto(`${B}/register`);
	await page.fill('input[name=name]', 'Reader');
	await page.fill('input[name=email]', `pdf-${Date.now()}@example.com`);
	await page.fill('input[name=password]', 'password123');
	await page.click('button:has-text("Create account")');
	await page.waitForURL('**/today');
	await page.locator('[data-guided-tour]').waitFor();
	await page.keyboard.press('Escape');

	const main = page.getByRole('main');
	const form = main.locator('form:has(input[name=text])').first();
	await form
		.locator('input[type=file]')
		.setInputFiles({ name: 'whole-guide.pdf', mimeType: 'application/pdf', buffer: makePdf() });
	await form.getByText('whole-guide.pdf').waitFor();
	const box = form.getByRole('textbox');
	await box.press('End');
	await box.press('Shift+Enter');
	await box.pressSequentially('Complete roadmap course');
	await box.press('Enter');

	const card = main.locator('a[data-pdf]');
	await card.waitFor();
	await page.getByText('Saved', { exact: true }).waitFor();
	check('a file and the words under it are one note', true);
	await card.getByText('PDF · 2 pages').waitFor();
	check('the card shows its first page', await card.locator('img').isVisible());
	const row = main.getByRole('listitem').filter({ has: page.locator('a[data-pdf]') });
	check(
		'there is one of them, with the words under the card',
		(await main.getByText('just now').count()) === 1 &&
			(await row.getByText('Complete roadmap course').isVisible())
	);
	await page.waitForTimeout(300);
	await page.screenshot({ path: `${out}/card.png` });

	await card.click();
	const reader = page.locator('[data-reader]');
	const first = reader.getByRole('region', { name: 'Page 1 of 2' });
	await first.locator('.pdf-words').getByText('The whole guide').waitFor();
	check('a click opens its pages in the reader', page.url().endsWith('/today'));
	const words = await first.locator('.pdf-words').getByText('The whole guide').boundingBox();
	const sheet = await first.boundingBox();
	check(
		'its words lie where they are drawn',
		!!words &&
			!!sheet &&
			Math.abs((words.x - sheet.x) / sheet.width - 60 / 595) < 0.01 &&
			Math.abs(words.width / sheet.width - 217 / 595) < 0.04
	);
	await page.screenshot({ path: `${out}/reader.png` });
	await page.keyboard.press('End');
	await reader.getByRole('region', { name: 'Page 2 of 2' }).getByText('Second page').waitFor();
	check('the keys scroll it', true);
	await page.keyboard.press('Home');
	await first.getByRole('link', { name: 'https://example.com/course' }).click();
	await reader.getByRole('button', { name: 'Back' }).click();
	await first.waitFor();
	check('a link in it opens over it, and Back leads to it again', true);
	await page.keyboard.press('Escape');
	await reader.waitFor({ state: 'detached' });
	check('Esc closes it', true);

	await page.setViewportSize({ width: 390, height: 800 });
	await card.click();
	await first.locator('.pdf-words').getByText('The whole guide').waitFor();
	await page.waitForTimeout(300);
	check('phone: nothing sticks out', await reader.evaluate((e) => e.scrollWidth <= e.clientWidth));
	await page.screenshot({ path: `${out}/phone.png` });
} catch (e) {
	await page.screenshot({ path: `${out}/failed.png` });
	check(String(e).split('\n').slice(0, 4).join(' '), false);
}
await browser.close();
process.exit(failed ? 1 : 0);
