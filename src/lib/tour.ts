// The tour: what Sketchroad is good for, each use told as a road. Shown to everyone at
// /tour and beside the menu at /guide. Its pictures: tests/smoke/tour-pictures.mjs.
import type { RoadIconName } from './road-icons.js';

export type TourStop = {
	title: string;
	/** one paragraph each */
	text: string[];
	icon: RoadIconName;
	/** static/tour/<name>.webp and <name>-dark.webp */
	picture?: { name: string; alt: string };
	/** where to do it, for people with an account */
	go?: { label: string; path: string };
};
export type Tour = {
	id: string;
	/** on its card and at its top */
	name: string;
	hint: string;
	/** what its flag says */
	goal: string;
	intro: string;
	stops: TourStop[];
};

const draw = {
	name: 'draw',
	alt: 'The editor: a road with stops on the left, the page of one stop beside it'
};
const road = {
	name: 'road',
	alt: 'A roadmap partly walked: the stops behind are inked, the next one is marked'
};
const today = {
	name: 'today',
	alt: 'Today, with a box to write in and the next step of each roadmap'
};
const explore = { name: 'explore', alt: 'Explore: cards, each with a small road on it' };
const together = { name: 'together', alt: 'Two people on one road, and how far each of them is' };

export const TOURS: Tour[] = [
	{
		id: 'learn',
		name: 'Learn something',
		hint: 'A skill, a language, a course, an exam',
		goal: 'You can do it',
		intro:
			'Learning goes wrong in two places: at the start, when there is too much of it, and in week three, when you forget where you were. A road helps with both.',
		stops: [
			{
				title: 'Find a road, or draw one',
				icon: 'place',
				text: [
					'Look in Explore first: somebody may have walked it already. “Add to my roadmaps” gives you a copy that is yours to change.',
					'Or draw your own. Pick “Learn something” to begin with a few stops and write over them, or paste a course outline and its lines become stops.'
				],
				picture: explore,
				go: { label: 'Open Explore', path: '/discover' }
			},
			{
				title: 'Fill the first stops, leave the rest',
				icon: 'book',
				text: [
					'Every stop is a page. Put in it what you need there: links, pictures, your notes, steps to tick off, a question to answer, or a choice where one of several is enough.',
					'Only the next two or three have to be good. The road can be changed while you walk it.'
				],
				picture: draw,
				go: { label: 'Draw a roadmap', path: '/roadmap/new?start=learn' }
			},
			{
				title: 'Do the next step on Today',
				icon: 'flag',
				text: [
					'Today shows what comes next on your roads, so you don’t have to look for it. Tick it there, on the road or in the project: it’s the same step.'
				],
				picture: today,
				go: { label: 'Open Today', path: '/today' }
			},
			{
				title: 'Write down what you don’t get',
				icon: 'talk',
				text: [
					'Start a line with ? and it becomes a question. It stays under Open loops until you write its answer, and the answer is kept with it.'
				],
				picture: {
					name: 'loops',
					alt: 'Open loops: questions still waiting for an answer, and to-dos'
				},
				go: { label: 'Open loops', path: '/open-loops' }
			},
			{
				title: 'Look it up again',
				icon: 'idea',
				text: [
					'Knowledge holds everything you wrote, in every project, and finds it by any word. With your own AI key, Ask answers from your notes and shows which ones it used.'
				],
				go: { label: 'Open Knowledge', path: '/knowledge' }
			}
		]
	},
	{
		id: 'trip',
		name: 'Plan a trip',
		hint: 'Days, bookings, places, pictures',
		goal: 'Home again, with a picture of it',
		intro:
			'One road from the first booking to the last photo, with everything about a day in one place.',
		stops: [
			{
				title: 'Lay out the days',
				icon: 'place',
				text: [
					'Pick “Go somewhere” and you get a stop for before, and one for each day. Pull them into another order whenever the plan changes.'
				],
				picture: draw,
				go: { label: 'Start a trip', path: '/roadmap/new?start=trip' }
			},
			{
				title: 'Put each day’s things in its stop',
				icon: 'place',
				text: [
					'The address, the map link, a photo of the ticket. Not sure where to sleep? Use “Pick one” and list the places: one of them is enough to go on.'
				]
			},
			{
				title: 'Give the bookings a day',
				icon: 'money',
				text: [
					'“Plan it for a day”, under a stop, puts it on Today when it’s due. A quick line works too: “[] Pay the hotel @fri”.'
				],
				picture: today,
				go: { label: 'Open Today', path: '/today' }
			},
			{
				title: 'Take the others along',
				icon: 'people',
				text: [
					'Send them the link from the road’s page. They see the road and its pages and tick off their own packing. The rest of what you keep here stays yours.'
				],
				picture: together
			},
			{
				title: 'Keep it',
				icon: 'camera',
				text: [
					'When the last stop is ticked, the road becomes a picture: every stop, the day you got there, and your photos along the way. Save it, or show someone.'
				]
			}
		]
	},
	{
		id: 'make',
		name: 'Build or make something',
		hint: 'An app, a film, a shop, a thesis',
		goal: 'It’s out there',
		intro:
			'A project keeps two things apart that usually get mixed up: the way there, and everything that comes up on it.',
		stops: [
			{
				title: 'Draw now, next and later',
				icon: 'build',
				text: [
					'Pick “Make something”. The first stop is the smallest version that works. Later stops can stay one line.'
				],
				picture: draw,
				go: { label: 'Draw it', path: '/roadmap/new?start=make' }
			},
			{
				title: 'Write everything in one box',
				icon: 'write',
				text: [
					'A plain line is a note, [] makes a to-do, ? a question. Add #project to file it, @fri to date it, +tag to group it. Lines indented under a to-do become its steps.',
					'In the project they line up as a timeline, so you can read later how it went.'
				],
				picture: {
					name: 'project',
					alt: 'A project: its timeline, the next step, and what is still open'
				},
				go: { label: 'Open Projects', path: '/projects' }
			},
			{
				title: 'Record what you decide, and why',
				icon: 'flag',
				text: [
					'In a project, “Record a decision” takes the choice, the reason and what else was possible. It can answer open questions at the same time, and ask you on a later day whether it still holds.'
				],
				picture: { name: 'decision', alt: 'A decision with its reason and the alternatives' },
				go: { label: 'Open Decisions', path: '/decisions' }
			},
			{
				title: 'Show it to others',
				icon: 'people',
				text: [
					'“Share” in a project makes a read-only link, or invites people with an account. They can read everything in it; only you can change it.'
				]
			},
			{
				title: 'Connect it with your tools',
				icon: 'code',
				text: [
					'With a token you can add and read items from a script, and webhooks tell another program when something was added or done.'
				],
				go: { label: 'API & webhooks', path: '/developers' }
			}
		]
	},
	{
		id: 'habit',
		name: 'Keep at something',
		hint: 'Running, reading, saving, quitting',
		goal: 'Still doing it',
		intro:
			'A streak counts the days you moved on. One or two days off don’t break it, and nothing turns red: the next stop is still the next stop.',
		stops: [
			{
				title: 'Make it a little harder each week',
				icon: 'study',
				text: [
					'Pick “Keep at it” and write what each week adds. Small enough that a bad week still gets one done.'
				],
				picture: draw,
				go: { label: 'Start one', path: '/roadmap/new?start=habit' }
			},
			{
				title: 'Get a nudge',
				icon: 'heart',
				text: [
					'In Settings, under Reminders: a short email at the hour you choose, or a nudge in this browser. It lists what’s due, so you don’t have to look.'
				],
				go: { label: 'Reminders', path: '/settings?section=reminders' }
			},
			{
				title: 'Stuck? Make the step smaller',
				icon: 'build',
				text: [
					'Split the stop into steps you could do in ten minutes. With your own AI key there’s also “I’m stuck here”, which suggests smaller first steps; you choose which go on the road.'
				]
			},
			{
				title: 'Do it with someone',
				icon: 'people',
				text: [
					'Walk the same road, each at your own pace. You see how far the other one is, and can wave.'
				],
				picture: together
			},
			{
				title: 'Look back at the week',
				icon: 'star',
				text: [
					'What you got done, how far your roads went, what you found out. It’s a page any time, and an email once a week if you want.'
				],
				picture: { name: 'week', alt: 'A look back at the week: roads that moved and things done' },
				go: { label: 'Look back', path: '/today/week' }
			}
		]
	},
	{
		id: 'chat',
		name: 'Use a chat with an AI',
		hint: 'ChatGPT, Claude, Gemini or another',
		goal: 'The plan is yours, not the chat’s',
		intro:
			'You asked for a plan, got a good one, and a week later it’s forty messages up in a chat you can’t find. This is how to keep it.',
		stops: [
			{
				title: 'Paste the chat',
				icon: 'talk',
				text: [
					'Copy the whole conversation, or just the answer that matters, into Import a chat.',
					'In ChatGPT and Claude you can leave out the copying: connect Sketchroad once in Settings, then say “Save this plan to Sketchroad as a roadmap” right in the chat.'
				],
				picture: { name: 'import', alt: 'Import a chat: a box to paste a conversation in' },
				go: { label: 'Import a chat', path: '/import' }
			},
			{
				title: 'Say what it should become',
				icon: 'idea',
				text: [
					'A roadmap, a project, a summary, only the to-dos, what’s still undecided, study notes, the links, or something in your own words.',
					'With your own AI key Sketchroad does the sorting. Without one it gives you a prompt to copy into any AI, and you paste back the answer.'
				]
			},
			{
				title: 'Check it before it’s saved',
				icon: 'star',
				text: [
					'You see every line first. Change it, leave some out, choose the project. The original chat can be kept with it.'
				],
				picture: {
					name: 'sorted',
					alt: 'The sorted chat as a road, with its name and details beside'
				}
			},
			{
				title: 'Walk it',
				icon: 'place',
				text: ['From here on it’s a road like any other, and its next step is on Today.'],
				picture: road,
				go: { label: 'My roadmaps', path: '/roadmap' }
			}
		]
	},
	{
		id: 'publish',
		name: 'Show others the way',
		hint: 'Teach, guide, or tell how it went',
		goal: 'Somebody walks your road',
		intro:
			'You know the way to something. Published, a road is a page anyone can read, tick off and take along, without an account.',
		stops: [
			{
				title: 'Finish your road, or tell it afterwards',
				icon: 'write',
				text: [
					'Any road of yours can be published. “Tell a story” is a good start for how something came about.'
				],
				picture: road,
				go: { label: 'My roadmaps', path: '/roadmap' }
			},
			{
				title: 'Write the page readers get',
				icon: 'write',
				text: [
					'You write right on it. Hide stops, add a note or a decision, choose the name readers see. Nothing you don’t see there becomes public.'
				],
				picture: {
					name: 'publish',
					alt: 'The publish page: the page as readers get it, with a few settings'
				}
			},
			{
				title: 'Let people find it',
				icon: 'star',
				text: [
					'Choose a category and switch on “Show it in Explore”. Leave it off, and only people with the link can read it. A link to it shows a picture of the road.'
				],
				picture: explore,
				go: { label: 'Open Explore', path: '/discover' }
			},
			{
				title: 'Change it, or take it back',
				icon: 'flag',
				text: [
					'What you change later stays private until you publish again. Unpublish, and its address stops working at once; copies people made are theirs.'
				]
			}
		]
	},
	{
		id: 'together',
		name: 'Do it with someone',
		hint: 'Training, studying, a move, a wedding',
		goal: 'You got there, both of you',
		intro:
			'There are three ways to let somebody in, and each shows them something different. Pick the smallest one that does it.',
		stops: [
			{
				title: 'Walk the same road',
				icon: 'people',
				text: [
					'For doing something side by side. Open a roadmap and make a link to walk along. Everyone ticks off their own steps, and you see how far the others are.',
					'They see the road and its pages, and nothing else you keep here.'
				],
				picture: together,
				go: { label: 'My roadmaps', path: '/roadmap' }
			},
			{
				title: 'Let them read the project',
				icon: 'book',
				text: [
					'For someone who should know how it’s going. “Share” in a project makes a link that anyone can read, without an account.'
				],
				go: { label: 'Open Projects', path: '/projects' }
			},
			{
				title: 'Talk about it there',
				icon: 'talk',
				text: [
					'Invite people by their Sketchroad email and choose whether they may comment. The project shows up under “Shared with me” in their menu. Changing it stays with you.'
				]
			},
			{
				title: 'Stop whenever you like',
				icon: 'home',
				text: [
					'Turn a link off and it no longer opens. Take somebody off the road or out of the project, and they no longer see it.'
				]
			}
		]
	},
	{
		id: 'days',
		name: 'Keep your days in order',
		hint: 'To-dos, thoughts and loose ends',
		goal: 'Nothing on your mind',
		intro: 'You don’t need a plan to use Sketchroad. A line a day is enough to begin with.',
		stops: [
			{
				title: 'Write it down as it comes',
				icon: 'write',
				text: [
					'On Today, type and press Enter. A plain line is a note, [] a to-do, ? a question. What you don’t finish comes back the next day, as still open.'
				],
				picture: today,
				go: { label: 'Open Today', path: '/today' }
			},
			{
				title: 'Stick up what has no place yet',
				icon: 'art',
				text: [
					'Notes, at the top right or ⌘J, are sticky notes that save while you write. Drag one out and it stays on the screen. Drop it on a pinned project to file it there.'
				]
			},
			{
				title: 'See every loose end at once',
				icon: 'star',
				text: [
					'Open loops lists what is unfinished or unanswered, from every project. Change the words in its sentence to see less of it.'
				],
				picture: {
					name: 'loops',
					alt: 'Open loops: questions still waiting for an answer, and to-dos'
				},
				go: { label: 'Open loops', path: '/open-loops' }
			},
			{
				title: 'Find anything',
				icon: 'idea',
				text: [
					'⌘K, or the search box at the top, finds notes, projects and decisions and goes to any page. Press ? for the other shortcuts.'
				]
			},
			{
				title: 'Take it with you',
				icon: 'work',
				text: [
					'Everything can be downloaded as Markdown or JSON in Settings, any time, and notes from elsewhere can be imported there.'
				],
				go: { label: 'Your data', path: '/settings?section=data' }
			}
		]
	}
];
export const tourOf = (id: string) => TOURS.find((t) => t.id === id);

/** Every part of the app in a sentence, in the order of the menu. */
export const PARTS: { name: string; text: string; path: string }[] = [
	{ name: 'Today', text: 'Write a line, see what’s due and what comes next.', path: '/today' },
	{
		name: 'Import a chat',
		text: 'A conversation with an AI becomes a road, to-dos or notes.',
		path: '/import'
	},
	{ name: 'Roadmap', text: 'Your roads: draw them, walk them, publish them.', path: '/roadmap' },
	{ name: 'Explore', text: 'Roads other people published, by category.', path: '/discover' },
	{
		name: 'Open loops',
		text: 'Every unfinished to-do and unanswered question.',
		path: '/open-loops'
	},
	{
		name: 'Projects',
		text: 'What belongs together, on a timeline. A roadmap is always part of one.',
		path: '/projects'
	},
	{ name: 'Decisions', text: 'What you chose, and the reason.', path: '/decisions' },
	{ name: 'Knowledge', text: 'Everything you wrote, to search or to ask.', path: '/knowledge' },
	{
		name: 'Settings',
		text: 'Reminders, your AI key, your data, your account.',
		path: '/settings'
	}
];
