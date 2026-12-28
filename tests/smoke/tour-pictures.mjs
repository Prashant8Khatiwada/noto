/* eslint-disable @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-argument, @typescript-eslint/no-unsafe-assignment, @typescript-eslint/no-unsafe-return, @typescript-eslint/restrict-plus-operands -- plain JavaScript */
// The pictures of the tour, taken of the app itself, by day and by night. Run it against
// a copy with its own database, never the real one: it makes two accounts there.
//   BASE=http://localhost:5199 DB=noto_smoke_tmp node tests/smoke/tour-pictures.mjs [name…]
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const { BASE, DB } = process.env;
if (!BASE || !DB || DB === 'noto_dev') throw new Error('Set BASE and DB to a throwaway copy');
const only = process.argv.slice(2);
const q = (sql) => execFileSync('psql', ['-d', DB, '-Atc', sql], { encoding: 'utf8' }).trim();
const stamp = Date.now();
const day = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);

const browser = await chromium.launch();
// the menu is 240 wide and the bar on top 56 high: what's taken is the page beside them
const clip = { x: 248, y: 64, width: 880, height: 550 };
async function person(name) {
	const ctx = await browser.newContext({
		viewport: { width: 1136, height: 640 },
		deviceScaleFactor: 1200 / 880
	});
	await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
	// no tour in the way
	await ctx.addInitScript("try{localStorage.setItem('sketchroad:toured','1')}catch{}");
	const page = await ctx.newPage();
	page.setDefaultTimeout(8000);
	const form = { name, email: `tour-${name}-${stamp}@example.com`, password: 'password123' };
	const send = async (path, body) => {
		const res = await ctx.request.post(BASE + path, {
			form: body,
			headers: { origin: BASE, accept: 'application/json', 'x-sveltekit-action': 'true' }
		});
		const out = await res.json();
		if (['failure', 'error'].includes(out.type)) throw new Error(path + JSON.stringify(out));
		return out;
	};
	await send('/register', form);
	return { page, send, id: q(`select id from "User" where email='${form.email.toLowerCase()}'`) };
}
const maya = await person('Maya');
const ben = await person('Ben');

const stop = (title, label = '', icon = '', note = '', parts = []) => [
	{ level: 0, kind: 'STEP', title, label, icon, note },
	...parts.map(([kind, t, url = '']) => ({ level: 1, kind, title: t, url, note: '' }))
];
async function draw(title, description, category, lines) {
	const road = { title, description, category, threadId: '', version: '', seen: [], lines };
	await maya.send('/roadmap/new?/save', { data: JSON.stringify(road) });
	return q(
		`select r.id from "Roadmap" r join "Thread" t on t.id=r."threadId" where t."userId"='${maya.id}' and t.title='${title}'`
	);
}
const tick = (road, title) =>
	maya.send(`/roadmap/${road}?/tick`, {
		node: q(`select id from "RoadNode" where "roadmapId"='${road}' and title='${title}'`),
		on: '1'
	});

const design = await draw(
	'Learn system design',
	'Enough to explain how a big site works, and to build a small one well.',
	'learning',
	[
		...stop('How the web answers', '', 'book', '', [
			['STEP', 'Read one good introduction'],
			['STEP', 'Explain it to someone']
		]),
		...stop('Databases', '', 'study', '', [
			['STEP', 'Indexes, by breaking a slow query'],
			['QUESTION', 'When is one database not enough?']
		]),
		...stop('Caching and queues', '', 'idea', '', [['STEP', 'Add a cache to the small app']]),
		...stop('Build something small', '', 'build', '', [['STEP', 'A link shortener']]),
		...stop('Show it to people', '', 'talk')
	]
);
const app = await draw('A booking app for salons', 'So nobody has to phone.', 'making', [
	...stop('One salon can take a booking', 'Now', 'build'),
	...stop('Ask three salons what they use', 'Now', 'people'),
	...stop('Reminders by text', 'Next', 'talk'),
	...stop('Ten salons pay for it', 'Later', 'money')
]);
for (const t of ['Read one good introduction', 'Explain it to someone', 'How the web answers'])
	await tick(design, t).catch(() => {});
await tick(design, 'Indexes, by breaking a slow query');
await tick(app, 'One salon can take a booking');
const slug = q(`select slug from "Thread" where "userId"='${maya.id}' and title like 'A booking%'`);
const write = (text) => maya.send('/items?/capture', { text });
await write(
	`Anna’s salon loses about five calls a day while cutting hair #${slug} @${day(-3)}\nPaper calendars win because everyone sees them #${slug} @${day(-1)}`
);
await write(`? Do they need online payment from the start #${slug}`);
await write(`[] Print the sketch for Anna’s salon #${slug} @${day(0)}`);
await write('[] Renew passport @today\n  photo\n  form');
await write('? Does the lease allow a cat');
const thread = q(`select id from "Thread" where "userId"='${maya.id}' and title like 'A booking%'`);
await maya.send('/decisions?/create', {
	title: 'Start with one city',
	decision: 'Only salons in our own city until ten of them pay',
	reasoning: 'We can visit them, and see what they really do at the counter.',
	alternatives: 'Launch everywhere at once: more sign-ups, and nobody we could ask.',
	threadId: thread,
	revisitAt: day(60)
});
const decision = q(`select id from "Decision" where "userId"='${maya.id}'`);
await maya.send(`/roadmap/${design}?/invite`, { x: '1' });
await ben.send(`/walk/${q(`select "walkToken" from "Roadmap" where id='${design}'`)}`, { x: '1' });

const answer = JSON.stringify({
	title: 'From tester to developer',
	description: 'Four months, evenings and one day at the weekend.',
	nextStep: 'Set up the first project',
	lines: [
		['Month 1: The basics, properly', ['JavaScript without a framework', 'Git every day']],
		['Month 2: Build something small', ['An app you’d use yourself', 'Put it online']],
		['Month 3: Show it to people', ['Ask two developers to read the code']],
		['Month 4: Find the first job', ['Ten applications, each with a note']]
	].map(([text, steps]) => ({ type: 'TODO', text, day: '', steps }))
});
const chat =
	'You: I’m a tester and want to become a developer. Four months, evenings only. How?\n\nAI: Then build one real thing instead of ten courses. Month 1: the basics, properly…';

// Explore as it is with our own roads in it (see scripts/official)
q(
	`update "PublishedRoad" p set listed=false from "User" u where u.id=p."userId" and not u.official`
);
const to = (text, up) => (page) =>
	page
		.getByText(text, { exact: true })
		.first()
		.evaluate((e, by) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - by), up);

const shots = {
	explore: '/discover',
	draw: '/roadmap/new?start=trip',
	road: [`/roadmap/${design}`, to('How the web answers', 260)],
	today: '/today',
	loops: '/open-loops',
	project: `/projects/${slug}`,
	decision: `/decisions/${decision}`,
	week: '/today/week',
	publish: [
		`/roadmap/publish?project=${thread}`,
		async (page) => {
			await page.getByLabel('Your public name').fill('Maya');
			await to('Not public yet', 100)(page);
		}
	],
	together: [
		`/roadmap/${design}`,
		async (page) => {
			await page
				.getByLabel('Link to walk along')
				.evaluate((e) => (e.value = 'https://sketchroad.example/walk/…'));
			await to('Show it to people', 200)(page);
		}
	],
	import: ['/import', (page) => page.getByLabel('Conversation', { exact: true }).fill(chat)],
	sorted: [
		'/import',
		async (page) => {
			await page.getByLabel('Conversation', { exact: true }).fill(chat);
			await page.getByRole('button', { name: 'Copy prompt' }).click();
			await page.getByLabel('Paste the answer here').fill(answer);
			await page.getByText('Check before saving').waitFor();
		}
	]
};
for (const [name, what] of Object.entries(shots)) {
	if (only.length && !only.includes(name)) continue;
	const [path, act] = Array.isArray(what) ? what : [what];
	for (const night of [false, true]) {
		// a new tab each time: Import a chat keeps its draft in the old one
		const page = await maya.page.context().newPage();
		await page.emulateMedia({ colorScheme: night ? 'dark' : 'light', reducedMotion: 'reduce' });
		await page.goto(BASE + path, { waitUntil: 'networkidle' });
		await act?.(page);
		await page.evaluate(() => document.activeElement?.blur());
		await page.waitForTimeout(300);
		const png = await page.screenshot({ clip });
		const webp = await page.evaluate(
			async (src) => {
				const img = new Image();
				img.src = src;
				await img.decode();
				const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 750 });
				c.getContext('2d').drawImage(img, 0, 0, 1200, 750);
				return c.toDataURL('image/webp', 0.86).split(',')[1];
			},
			`data:image/png;base64,${png.toString('base64')}`
		);
		const file = new URL(`../../static/tour/${name}${night ? '-dark' : ''}.webp`, import.meta.url);
		writeFileSync(file, Buffer.from(webp, 'base64'));
		await page.close();
	}
	console.log(name);
}
await browser.close();
