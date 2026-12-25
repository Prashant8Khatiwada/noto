import type { CategoryId } from '#lib/categories.js';
import type { RoadIconName } from '#lib/road-icons.js';

// The roadmaps Sketchroad itself publishes. Written to be useful on their own: every link
// was tried, and nothing claims more than it can keep. Add one at the top and run
// `pnpm official <email>` again; those already published are left alone.

type Part = {
	kind: 'STEP' | 'LINK' | 'QUESTION' | 'CHOICE';
	title: string;
	url?: string;
	note?: string;
	options?: string[];
};
type Stop = { label: string; title: string; icon: RoadIconName; note: string; parts: Part[] };
export type OfficialRoad = {
	title: string;
	category: CategoryId;
	about: string;
	intro: string;
	stops: Stop[];
};

const todo = (title: string, note = ''): Part => ({ kind: 'STEP', title, note });
const ask = (title: string): Part => ({ kind: 'QUESTION', title });
const link = (title: string, url: string, note = ''): Part => ({ kind: 'LINK', title, url, note });
const pick = (title: string, ...options: string[]): Part => ({ kind: 'CHOICE', title, options });
const stop = (
	label: string,
	title: string,
	icon: RoadIconName,
	note: string,
	...parts: Part[]
): Stop => ({ label, title, icon, note, parts });

/** As the roadmap editor would send it. */
export const linesOf = (road: OfficialRoad) =>
	road.stops.flatMap((s) => [
		{ level: 0, kind: 'STEP', title: s.title, note: s.note, label: s.label, icon: s.icon },
		...s.parts.flatMap(({ options = [], ...p }) => [
			{ note: '', ...p, level: 1 },
			...options.map((title) => ({ level: 2, kind: 'STEP', title, note: '' }))
		])
	]);

export const ROADS: OfficialRoad[] = [
	{
		title: 'Build your first website',
		category: 'making',
		about: 'From an empty file to a page anyone can visit.',
		intro:
			'You need a computer, a browser and a text editor. You don’t need a course, a framework or a paid tool.\n\nThe page you make is small on purpose. A small page that is online teaches more than a big one that isn’t.',
		stops: [
			stop(
				'First',
				'Decide what the page is for',
				'idea',
				'Pick something real and small: a page about you, a menu for a friend’s café, a guide to your street. Real words make every later decision easier.',
				pick(
					'What will it be?',
					'A page about me',
					'A page for somebody I know',
					'A guide to something I know well'
				),
				todo('Write all the words of the page, in plain text')
			),
			stop(
				'HTML',
				'Put the words on a page',
				'write',
				'HTML says what each thing is: a heading, a paragraph, a list, a link. It isn’t about looks yet, so let it be ugly.',
				todo('Make a file called index.html and open it in your browser'),
				todo('Use a heading, a paragraph, a list, a link and a picture'),
				link(
					'Learn web development, by MDN',
					'https://developer.mozilla.org/en-US/docs/Learn_web_development',
					'Start here and come back whenever a word is new.'
				)
			),
			stop(
				'CSS',
				'Make it pleasant to read',
				'art',
				'Most of good design on a first page is text: a comfortable size, lines that aren’t too long, and enough space around things.',
				todo('Set the font, the text size and a maximum width'),
				todo('Choose two colours and use no others'),
				link(
					'Flexbox Froggy',
					'https://flexboxfroggy.com/',
					'A game that teaches placing things in a row.'
				),
				link('Grid Garden', 'https://cssgridgarden.com/', 'The same for grids.')
			),
			stop(
				'Everyone',
				'Make it work for other people',
				'people',
				'Your page will be opened on phones, in bright sun, and by people who can’t see it or don’t use a mouse.',
				todo('Look at it on a phone'),
				todo('Go through it with only the Tab key'),
				todo('Describe every picture in its alt text'),
				link('Learn accessibility, by web.dev', 'https://web.dev/learn/accessibility')
			),
			stop(
				'Online',
				'Put it where anyone can visit',
				'launch',
				'This is the stop people put off. Do it before the page feels finished.',
				link('GitHub Pages', 'https://pages.github.com/', 'Hosts a simple page for free.'),
				todo('Publish the page'),
				todo('Send the address to one person and watch them use it')
			),
			stop(
				'And then',
				'Choose what comes next',
				'flag',
				'You’ve made a website. What you learn now depends on what annoyed you while making it.',
				pick(
					'What’s next?',
					'Make it do something, with JavaScript',
					'Make it look better',
					'Make a second page for somebody else'
				),
				link('The Modern JavaScript Tutorial', 'https://javascript.info/')
			)
		]
	},
	{
		title: 'Learn Python by making things',
		category: 'learning',
		about: 'Five small programs, each a little harder than the last.',
		intro:
			'Reading about programming feels like learning, and mostly isn’t. Here every stop ends with a program that you wrote.\n\nGet stuck for a while before you look things up. That’s the part that stays.',
		stops: [
			stop(
				'Set up',
				'Run one line',
				'flag',
				'Getting started is often the most annoying part. Once a single line runs, the worst is over.',
				todo('Install Python and print your name'),
				link(
					'The Python tutorial',
					'https://docs.python.org/3/tutorial/',
					'The official one. Good to look things up in.'
				),
				pick(
					'Which guide will you follow?',
					'A free book: Automate the Boring Stuff',
					'Video lectures: CS50’s Python course'
				)
			),
			stop(
				'Program 1',
				'A guessing game',
				'code',
				'The computer thinks of a number and you guess. It needs variables, a condition and a loop, and with those three you can already do a lot.',
				todo('Say “higher” or “lower” after each guess'),
				todo('Count the guesses'),
				todo('Survive somebody typing “banana”')
			),
			stop(
				'Program 2',
				'Something that remembers',
				'write',
				'A list of what you’ve read, or what you owe. Close the program, open it again, and it’s still there.',
				todo('Add, show and remove things'),
				todo('Keep them in a file'),
				todo('Split the program into functions')
			),
			stop(
				'Program 3',
				'A chore you never do by hand again',
				'build',
				'Rename two hundred photos, tidy your downloads, add up a spreadsheet. Work on a copy of your files, not on the only ones you have.',
				ask('Which boring thing do I do every week?'),
				todo('Write it, and try it on a copy first'),
				link(
					'Automate the Boring Stuff with Python',
					'https://automatetheboringstuff.com/',
					'Free to read online.'
				)
			),
			stop(
				'Practice',
				'Short exercises',
				'study',
				'Reading how others solved the same small thing is the quickest way to better habits.',
				link('Python on Exercism', 'https://exercism.org/tracks/python'),
				todo('Solve ten, and read another solution after each')
			),
			stop(
				'Program 4',
				'Tests',
				'star',
				'Go back to an old program and write down, in code, what it should do. Then change it without fear.',
				link('Get started with pytest', 'https://docs.pytest.org/en/stable/getting-started.html'),
				todo('Write three tests for a program of yours'),
				todo('Break the program on purpose and watch them fail')
			),
			stop(
				'Program 5',
				'One of your own',
				'trophy',
				'Nobody tells you what to build now. Keep it small enough to finish.',
				ask('Who besides me would use it?'),
				todo('Write down what the first version does not do'),
				todo('Finish it and show it to somebody'),
				link(
					'CS50’s Introduction to Programming with Python',
					'https://cs50.harvard.edu/python/',
					'If you’d like a whole course after this.'
				)
			)
		]
	},
	{
		title: 'Git without the fear',
		category: 'learning',
		about: 'The few commands you need every day, and how to get out of trouble.',
		intro:
			'Git has a lot of commands and you need about ten. This road goes through them in the order you’ll meet them, in a folder where nothing can go wrong.',
		stops: [
			stop(
				'Why',
				'What a commit is',
				'idea',
				'A commit is a picture of your whole project at one moment, with a note about why. Everything else in Git is about making, naming and moving between those pictures.',
				link(
					'Pro Git, the book',
					'https://git-scm.com/book/en/v2',
					'Free. The first two chapters are enough for now.'
				)
			),
			stop(
				'Alone',
				'Save your work',
				'code',
				'Make a practice folder and do this ten times, until your fingers know it.',
				todo('Start one with git init'),
				todo('Change a file and look with git status and git diff'),
				todo('Save it with git add and git commit'),
				todo('Read what you did with git log')
			),
			stop(
				'Branches',
				'Try something without risk',
				'mountain',
				'A branch is only a name that points at a commit. Making one costs nothing, so make many.',
				todo('Make one with git switch -c'),
				todo('Merge it back'),
				todo('Cause a conflict on purpose and solve it'),
				link(
					'Learn Git Branching',
					'https://learngitbranching.js.org/',
					'Shows the commits move while you type.'
				)
			),
			stop(
				'Oops',
				'Undo things',
				'heart',
				'What you have committed is very hard to lose. What you haven’t committed can be gone for good, so commit often.',
				todo('Throw away a change with git restore'),
				todo('Take back a commit with git revert'),
				todo('Find a lost commit with git reflog'),
				link(
					'Oh Shit, Git!?!',
					'https://ohshitgit.com/',
					'What went wrong, and the way out. Keep it bookmarked.'
				)
			),
			stop(
				'Together',
				'Work with others',
				'people',
				'Pull before you start, push when you’re done, and never rewrite commits that somebody else already has.',
				link(
					'Hello World, by GitHub',
					'https://docs.github.com/en/get-started/start-your-journey/hello-world',
					'Your first pull request.'
				),
				todo('Open a pull request, even if it’s to yourself'),
				todo('Write a commit message that says why, not what')
			)
		]
	},
	{
		title: 'Run your first five kilometres',
		category: 'health',
		about: 'Nine weeks, three runs a week, from the sofa.',
		intro:
			'This follows the idea of Couch to 5K, the free plan of the NHS: run a little, walk a little, and slowly swap one for the other.\n\nIf you have a health condition, or haven’t moved much in a long time, talk to a doctor before you begin. Repeat a week whenever you need to.',
		stops: [
			stop(
				'Before',
				'Get ready',
				'home',
				'You need shoes that don’t hurt. Everything else can wait until you know that you like it.',
				link(
					'Couch to 5K, by the NHS',
					'https://www.nhs.uk/better-health/get-active/get-running-with-couch-to-5k/',
					'The plan itself, and a free app.'
				),
				todo('Find shoes that are comfortable'),
				ask('Which three days suit me, with a day of rest between them?')
			),
			stop(
				'Week 1',
				'Slower than you think',
				'health',
				'Walk to warm up, then take turns: a minute of running, a minute and a half of walking. You should be able to talk while you run. If you can’t, slow down.',
				todo('Run 1'),
				todo('Run 2'),
				todo('Run 3')
			),
			stop(
				'Weeks 2 to 4',
				'It starts to feel normal',
				'music',
				'The running parts get longer and the walks shorter. Tired legs are fine. Pain in one spot isn’t: rest until it’s gone.',
				todo('Finish week 2'),
				todo('Finish week 3'),
				todo('Finish week 4')
			),
			stop(
				'Week 5',
				'The run that looks impossible',
				'mountain',
				'At the end of this week the plan asks for twenty minutes without a walk. It looks like a big jump. Go as slowly as you like: slow counts.',
				todo('Run twenty minutes without stopping')
			),
			stop(
				'Weeks 6 to 8',
				'Longer',
				'watch',
				'Not every run will be good. A bad one still counts, and says nothing about the next.',
				todo('Finish week 6'),
				todo('Finish week 7'),
				todo('Finish week 8')
			),
			stop(
				'Week 9',
				'Half an hour',
				'trophy',
				'Thirty minutes of running. For many people that’s a little less than five kilometres, and it doesn’t matter: the distance comes by itself if you keep going.',
				todo('Run for thirty minutes'),
				todo('Run five kilometres, in any time'),
				ask('What will make me go out next week too?')
			)
		]
	},
	{
		title: 'Your first conversation in a new language',
		category: 'learning',
		about: 'Three months to fifteen slow, imperfect, real minutes.',
		intro:
			'The goal isn’t to be fluent. It’s to talk with a person for fifteen minutes, with mistakes, and to understand each other.\n\nA little every day beats a lot on Sundays.',
		stops: [
			stop(
				'Week 1',
				'Why this language',
				'heart',
				'You’ll want to stop around week five. A reason that is really yours is what gets you past it.',
				ask('Who do I want to talk to?'),
				todo('Choose a time of the day, and keep it to twenty minutes')
			),
			stop(
				'Weeks 1 and 2',
				'The sounds',
				'music',
				'Learn to hear and say the sounds before you learn many words. It’s hard to correct later.',
				todo('Listen every day, even if you understand nothing'),
				todo('Record yourself and compare')
			),
			stop(
				'Weeks 3 to 6',
				'The words you’d really use',
				'book',
				'Not lists of animals. The words for your work, your family, your food. Learn them in short sentences.',
				link(
					'Anki',
					'https://apps.ankiweb.net/',
					'Cards that come back just before you’d forget them.'
				),
				todo('Make your own cards, ten a day at most'),
				todo('Learn the most common verbs')
			),
			stop(
				'Weeks 5 to 8',
				'Talk to yourself',
				'talk',
				'Say what you’re doing while you cook. Every time a word is missing, you’ve found the next card.',
				todo('Describe your day aloud, five days in a row'),
				todo('Learn to say “slower, please” and “how do you say…?”')
			),
			stop(
				'Weeks 9 to 11',
				'Write to somebody',
				'write',
				'Writing gives you time to think, and somebody who answers.',
				link(
					'Language exchanges',
					'https://www.language-exchanges.org/',
					'Find someone who is learning your language.'
				),
				todo('Find a partner'),
				todo('Ask them to correct only the mistakes that confuse')
			),
			stop(
				'Week 12',
				'Fifteen minutes',
				'party',
				'You’ll forget words that you know. Everybody does. Laugh and go around them.',
				todo('Prepare five questions to ask'),
				todo('Have the conversation'),
				todo('Write down what you wanted to say and couldn’t')
			)
		]
	},
	{
		title: 'Cook five dinners by heart',
		category: 'home',
		about: 'Five dishes you can make without looking anything up.',
		intro:
			'You don’t need fifty recipes. Five dinners that you know by heart cover most evenings, and each one here teaches something that works in a hundred others.',
		stops: [
			stop(
				'First',
				'A kitchen that’s ready',
				'home',
				'One good knife, one pan, one pot, a board. Salt, oil, something sour, onions and garlic.',
				todo('Sharpen the knife, or have it done'),
				todo('Learn to chop an onion'),
				link(
					'Cooking food safely',
					'https://www.food.gov.uk/safety-hygiene/cooking-your-food',
					'By the UK’s Food Standards Agency. Worth reading once.'
				)
			),
			stop(
				'Dinner 1',
				'Pasta with a simple sauce',
				'food',
				'What it teaches: salt the water, and use some of that water in the sauce. It makes the sauce cling.',
				todo('Make it with the recipe'),
				todo('Make it without')
			),
			stop(
				'Dinner 2',
				'A tray of roasted vegetables',
				'food',
				'What it teaches: a hot oven and space. Crowded vegetables steam, spread out ones brown.',
				todo('Make it once'),
				todo('Make it again with other vegetables')
			),
			stop(
				'Dinner 3',
				'A pot of lentils or beans',
				'food',
				'What it teaches: spices fried in oil taste of more than spices thrown in water. It’s cheap, and better the next day.',
				todo('Make a big pot'),
				todo('Freeze half')
			),
			stop(
				'Dinner 4',
				'Fried rice',
				'food',
				'What it teaches: have everything cut before the pan is hot. Use rice that was cooled quickly and kept in the fridge.',
				todo('Make it from what’s left over')
			),
			stop(
				'Dinner 5',
				'The one you grew up with',
				'heart',
				'What it teaches: ask the person who makes it. They’ll say “until it looks right”, so go and watch.',
				ask('Who can show me?'),
				todo('Cook it with them, and write it down')
			),
			stop(
				'And then',
				'Taste, and change it',
				'star',
				'When something is dull, it’s usually short of salt or of something sour. Add a little, taste, and add again.',
				link(
					'Salt Fat Acid Heat',
					'https://www.saltfatacidheat.com/',
					'Samin Nosrat’s book on exactly this.'
				),
				todo('Cook for a friend, without a recipe')
			)
		]
	},
	{
		title: 'Launch a small side project',
		category: 'making',
		about: 'From an idea to the first people who use it.',
		intro:
			'Most side projects end quietly, half built. This road is short so that yours doesn’t. It puts talking to people first and building second, because that order saves the most time.',
		stops: [
			stop(
				'Week 1',
				'Find the problem',
				'talk',
				'Talk with five people about how they do it today. Don’t mention your idea: people are kind, and kindness is misleading.',
				ask('Who has this problem, and how do they get by now?'),
				todo('Talk with five people'),
				link(
					'The Mom Test',
					'https://www.momtestbook.com/',
					'A short book on asking questions that people can’t be polite about.'
				)
			),
			stop(
				'Week 2',
				'Decide what to leave out',
				'idea',
				'Write one sentence: who it’s for and what it does for them. Everything that isn’t in it waits.',
				todo('Write the sentence'),
				todo('Write a list of what the first version won’t do'),
				pick(
					'Is it worth going on?',
					'Yes, they asked when they can have it',
					'No, and that was a cheap way to find out'
				)
			),
			stop(
				'Weeks 3 to 5',
				'Build the one thing',
				'build',
				'Use the tools you know already. A project is a bad time to learn four new ones.',
				todo('Make the one thing work from start to end'),
				todo('Put it online while it’s still ugly'),
				todo('Let one of the five try it while you watch and say nothing')
			),
			stop(
				'Week 6',
				'Make it ready for strangers',
				'work',
				'Strangers don’t have you beside them.',
				todo('Write a first page that says what it is in one line'),
				todo('Make sure errors reach you'),
				todo('Back up the data, and try to restore it'),
				ask('How does somebody reach me when it breaks?')
			),
			stop(
				'Week 7',
				'Tell people',
				'launch',
				'One message to somebody who has the problem is worth more than a post that everyone scrolls past.',
				todo('Write to the five people from the first week'),
				todo('Show it in one place where such people already are'),
				link(
					'How to do a Show HN',
					'https://news.ycombinator.com/showhn.html',
					'If it’s something for technical people.'
				)
			),
			stop(
				'Week 8',
				'Listen, then choose',
				'flag',
				'Look at who came back, not at who came.',
				ask('Did anybody use it twice?'),
				pick(
					'What now?',
					'Keep going',
					'Change who it’s for',
					'Stop, and write down what I learned'
				)
			)
		]
	},
	{
		title: 'Get ready for a software interview',
		category: 'work',
		about: 'Six weeks, without giving up your evenings to puzzles alone.',
		intro:
			'Interviews test a skill of their own: thinking aloud while somebody watches. It can be practised like any other.\n\nCompanies differ, so ask yours what to expect. They usually tell you.',
		stops: [
			stop(
				'Week 1',
				'Know what’s coming',
				'idea',
				'Prepare for the interview you’ll have, not for all of them.',
				todo('Ask the recruiter what each round is about'),
				todo('Read the job description and mark what you can show'),
				ask('Which part worries me most?')
			),
			stop(
				'Weeks 1 to 4',
				'Coding, a little every day',
				'code',
				'One problem done slowly beats five in a hurry. After half an hour without an idea, read the solution, then write it yourself the next day.',
				link('NeetCode', 'https://neetcode.io/', 'Problems sorted by the idea behind them.'),
				todo('Arrays, strings and hash maps'),
				todo('Trees and graphs'),
				todo('Say aloud what you’re doing, each time')
			),
			stop(
				'Weeks 3 and 4',
				'Designing systems',
				'build',
				'There’s no right answer here. They want to hear what you ask, and what you give up for what.',
				link('The System Design Primer', 'https://github.com/donnemartin/system-design-primer'),
				link(
					'Designing Data-Intensive Applications',
					'https://dataintensive.net/',
					'The book, if you have more time.'
				),
				todo('Draw a system that you’ve worked on, from memory')
			),
			stop(
				'Week 5',
				'Your own stories',
				'people',
				'Five true stories answer most questions about working with others. Say what you did, not only what “we” did.',
				todo('Something that went well'),
				todo('Something that failed, and what you changed'),
				todo('A disagreement, and how it ended'),
				todo('Tell each one aloud in two minutes')
			),
			stop(
				'Week 6',
				'Practise with a person',
				'talk',
				'It will feel awkward. That’s why it should happen here first.',
				link(
					'Pramp',
					'https://www.pramp.com/',
					'Practice interviews with others who are preparing.'
				),
				todo('Do two practice interviews'),
				todo('Write down five questions for them')
			),
			stop(
				'The day',
				'Go in rested',
				'star',
				'Nothing you learn the evening before will help as much as sleep.',
				todo('Test the camera, the microphone and the link'),
				todo('Afterwards, write down what they asked')
			)
		]
	},
	{
		title: 'Plan your first trek of several days',
		category: 'travel',
		about: 'From choosing the route to the first evening on the way.',
		intro:
			'For a walk of three to seven days on marked paths, with places to sleep along the way. It isn’t a guide to climbing or to going off the path.\n\nRules, permits and paths change. Check them for your route, with people who are there now.',
		stops: [
			stop(
				'3 months before',
				'Choose a route that’s too easy',
				'mountain',
				'Look at how much it climbs in a day, not only how far it goes. Then take the easier of the two you like.',
				ask('How far can I walk today with a bag, and still like it?'),
				todo('Find out which months are safe there'),
				pick(
					'How will you go?',
					'With a guide',
					'With friends who’ve done it',
					'With friends, all of us new'
				)
			),
			stop(
				'2 months before',
				'Papers and money',
				'money',
				'',
				todo('Look up permits and visas on official pages'),
				todo('Get insurance, and read what it says about altitude and rescue'),
				todo('Work out the cost, and add some for a day lost to weather')
			),
			stop(
				'2 months before',
				'Get your legs ready',
				'health',
				'Walk with the bag that you’ll carry, and walk downhill too. That’s what hurts later.',
				todo('Walk every weekend, a little longer each time'),
				todo('Walk two days in a row'),
				todo('Break in your boots now, not there')
			),
			stop(
				'1 month before',
				'If it goes up high',
				'plane',
				'Altitude sickness can hit anybody, however fit, and it can kill. Go up slowly, plan days of rest, and never go higher with symptoms. If they get worse, go down.',
				link(
					'Altitude sickness, by the NHS',
					'https://www.nhs.uk/conditions/altitude-sickness/',
					'The signs, and what to do.'
				),
				todo('Learn the signs, and make sure that everyone in the group has'),
				todo('Talk with a doctor if you have a condition or take medicine')
			),
			stop(
				'1 week before',
				'Pack, then take things out',
				'work',
				'Lay everything on the floor. What you’re unsure about stays at home, except for warm clothes, rain clothes and first aid.',
				todo('Pack and weigh the bag'),
				todo('Save the map so that it works without a signal'),
				todo('Give somebody at home the route and the day you’ll be back')
			),
			stop(
				'The day',
				'Start slowly',
				'flag',
				'Begin early, drink often, and stop before you’re tired. Turning back is a plan too.',
				todo('Reach the first evening'),
				todo('Write down one thing about the day')
			)
		]
	},
	{
		title: 'Read twelve books this year',
		category: 'life',
		about: 'One a month, and permission to give up on the bad ones.',
		intro:
			'Twelve books is about ten or fifteen minutes a day for most people. The trick isn’t reading faster. It’s having the next book ready, and not finishing the ones you don’t like.',
		stops: [
			stop(
				'January',
				'Begin with a short one',
				'book',
				'Something under two hundred pages that you’re really curious about. Not the one you think you should read.',
				todo('Choose a time and a place, and leave the book there'),
				todo('Finish one short book')
			),
			stop(
				'Until March',
				'Never be without the next one',
				'idea',
				'The gap between two books is where the habit ends.',
				todo('Write a list of ten that you’d like'),
				todo('Ask two friends which one they gave away most often'),
				todo('Read two books')
			),
			stop(
				'Until June',
				'Learn to stop',
				'heart',
				'If you aren’t curious after fifty pages, put it down. It isn’t failing. It makes room.',
				todo('Give up on one, without guilt'),
				todo('Read three books')
			),
			stop(
				'Until September',
				'Go somewhere new',
				'place',
				'By now it’s a habit, and a habit can carry a stranger book.',
				pick(
					'One of these',
					'A book from a country I’ve never read',
					'A book older than a hundred years',
					'A book about something I know nothing of'
				),
				link(
					'Standard Ebooks',
					'https://standardebooks.org/',
					'Old books, free and beautifully made.'
				),
				link('Project Gutenberg', 'https://www.gutenberg.org/', 'Many more of them.'),
				todo('Read three books')
			),
			stop(
				'Until December',
				'Keep something of it',
				'write',
				'Three lines after each book are enough: what it’s about, what you’ll remember, and who should read it.',
				todo('Write three lines about each one'),
				todo('Read three books')
			),
			stop(
				'New Year’s Eve',
				'Look back',
				'party',
				'It doesn’t have to be twelve.',
				ask('Which one would I read again?'),
				todo('Give that one to somebody')
			)
		]
	}
];
