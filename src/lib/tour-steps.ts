// The guided tours (/tour): each is a few steps through one part of the app itself, picked
// from a list. What Sketchroad is good for is another thing, told in tour.ts.

export type TourStep = {
	/** the page it's on, with its search */
	path: string;
	/** what to point at: the first of these that can be seen */
	find: string[];
	title: string;
	text: string;
	/** lines written into the box on Today while this step is shown */
	types?: string[];
	/** the board of sticky notes is open while this step is shown */
	notes?: boolean;
	/** static/tour/<name>.webp: how the page looks once it's in use */
	picture?: { name: string; alt: string };
};
export type Tour = { id: string; name: string; hint: string; steps: TourStep[] };

/** Its line in the menu, or on phones, where the menu is closed, the page's name. */
const menu = (path: string) => [`nav[aria-label="Main"] a[href$="${path}"]`, 'main h1'];
const labelled = (...names: string[]) => names.map((n) => `main [aria-label="${n}"]`);

export const TOUR_GROUPS: { name: string; tours: Tour[] }[] = [
	{
		name: 'Write',
		tours: [
			{
				id: 'start',
				name: 'The first minute',
				hint: 'The three things to know',
				steps: [
					{
						path: '/today',
						find: ['main [data-tour="write"]'],
						title: 'Everything starts in this box',
						text: 'Write a line and press Enter. That’s all it takes.',
						types: ['Found a good course on Python']
					},
					{
						path: '/roadmap',
						find: menu('/roadmap'),
						title: 'Bigger things get a road',
						text: 'Draw the way to a goal, then walk it stop by stop.',
						picture: { name: 'road', alt: 'A roadmap partly walked: the stops behind are inked' }
					},
					{
						path: '/today',
						find: ['[data-tour="search"]'],
						title: 'Lost? Come here',
						text: 'Search, or jump to any page. Type /tour to see how any other part works.'
					}
				]
			},
			{
				id: 'write',
				name: 'To-dos, questions, dates',
				hint: 'The small marks that sort a line',
				steps: [
					{
						path: '/today',
						find: ['main [data-tour="write"]'],
						title: 'One mark makes it a to-do',
						text: '[] in front is a to-do, ? is a question, @fri gives it a day. Under the box you see what it becomes.',
						types: ['[] Do the first lesson @fri', '? Which editor should I use']
					},
					{
						path: '/today',
						find: labelled('Marks'),
						title: 'No need to remember them',
						text: 'Click one to put it in. Rest on it to see an example.'
					}
				]
			},
			{
				id: 'paste',
				name: 'Paste long texts and files',
				hint: 'Docs, chats, pictures',
				steps: [
					{
						path: '/today',
						find: ['main [data-tour="write"]'],
						title: 'Paste it, press Enter',
						text: 'A page of docs or a whole chat is saved as one note. Headings, code and tables stay as they were.'
					},
					{
						path: '/today',
						find: labelled('Attach a file or image'),
						title: 'Pictures and PDFs too',
						text: 'Attach them here, or paste or drop them in the box.'
					}
				]
			},
			{
				id: 'notes',
				name: 'Sticky notes',
				hint: 'For what has no place yet',
				steps: [
					{
						path: '/today',
						find: ['[data-tour="notes"]'],
						title: 'They’re on every page',
						text: 'Open them here or with ⌘J.'
					},
					{
						path: '/today',
						find: ['aside[aria-label="Sticky notes"]'],
						notes: true,
						title: 'Write, and it’s saved',
						text: 'Drag a note onto the page and it stays in sight, wherever you go.'
					}
				]
			}
		]
	},
	{
		name: 'Roads',
		tours: [
			{
				id: 'draw',
				name: 'Draw a road',
				hint: 'From an idea to its stops',
				steps: [
					{
						path: '/roadmap/new',
						find: ['main ul', 'main h1'],
						title: 'Pick what it’s for',
						text: 'You get an example to write over. Or start with nothing.'
					},
					{
						path: '/roadmap/new?start=learn',
						find: ['main textarea[data-stop]'],
						title: 'Write on the road itself',
						text: 'Click a name and change it. Paste a list and each line becomes a stop.'
					},
					{
						path: '/roadmap/new?start=learn',
						find: labelled('On this stop'),
						title: 'Every stop has a page',
						text: 'Notes, or a whole page of documentation. It opens as a page to read.'
					},
					{
						path: '/roadmap/new?start=learn',
						find: labelled('Put in this stop'),
						title: 'Put things in it',
						text: 'Links, questions, choices and pictures. Then press Walk it.'
					}
				]
			},
			{
				id: 'walk',
				name: 'Walk a road',
				hint: 'One stop at a time',
				steps: [
					{
						path: '/roadmap',
						find: menu('/roadmap'),
						title: 'Tick, and the road is inked',
						text: 'Open a stop, do its steps, go on to the next.',
						picture: { name: 'road', alt: 'A roadmap partly walked: the stops behind are inked' }
					},
					{
						path: '/roadmap',
						find: menu('/roadmap'),
						title: 'Read without leaving',
						text: 'Under a link, choose Read here, or Visit to go to the site.'
					}
				]
			},
			{
				id: 'journal',
				name: 'Write about the way',
				hint: 'Journal, points, pictures',
				steps: [
					{
						path: '/journal',
						find: menu('/journal'),
						title: 'Every stop has a story',
						text: 'Finish a stop, answer a few questions, and they read as a page. That’s what earns points, not the tick.'
					}
				]
			},
			{
				id: 'chat',
				name: 'Turn an AI chat into a plan',
				hint: 'From ChatGPT, Claude or Gemini',
				steps: [
					{
						path: '/import',
						find: labelled('Conversation'),
						title: 'Paste the chat',
						text: 'All of it, or only the answer that matters.'
					},
					{
						path: '/import',
						find: ['main fieldset', 'main h2'],
						title: 'Say what it should become',
						text: 'A road, to-dos, notes. You check every line before it’s saved.',
						picture: { name: 'sorted', alt: 'A chat sorted into a road' }
					}
				]
			},
			{
				id: 'explore',
				name: 'Roads of others, and yours',
				hint: 'Explore and publish',
				steps: [
					{
						path: '/discover',
						find: labelled('Search roadmaps'),
						title: 'Somebody may have walked it',
						text: 'Find a road and add it to your own.'
					},
					{
						path: '/roadmap',
						find: menu('/roadmap'),
						title: 'Yours can be published too',
						text: 'You choose what others see before it’s out.',
						picture: { name: 'publish', alt: 'Publishing a road: what others will see' }
					}
				]
			}
		]
	},
	{
		name: 'Keep track',
		tours: [
			{
				id: 'loops',
				name: 'Open loops',
				hint: 'What isn’t finished',
				steps: [
					{
						path: '/open-loops',
						find: menu('/open-loops'),
						title: 'Nothing gets lost',
						text: 'Every unfinished to-do and unanswered question waits here.',
						picture: {
							name: 'loops',
							alt: 'Open loops: questions waiting for an answer, and to-dos'
						}
					},
					{
						path: '/open-loops',
						find: labelled('Type: To-dos and questions', 'Project: Every project'),
						title: 'See only what you need',
						text: 'Click a word in this line to change it.'
					}
				]
			},
			{
				id: 'projects',
				name: 'Projects',
				hint: 'What belongs together',
				steps: [
					{
						path: '/projects',
						find: menu('/projects'),
						title: 'All of it in one place',
						text: 'Its road, its notes, its questions and what you look up again.',
						picture: { name: 'project', alt: 'A project with its timeline and next step' }
					},
					{
						path: '/today',
						find: ['main [data-tour="write"]'],
						title: 'File a line from anywhere',
						text: 'Type # and pick the project.',
						types: ['Called the landlord #']
					}
				]
			},
			{
				id: 'decisions',
				name: 'Decisions',
				hint: 'What you chose, and why',
				steps: [
					{
						path: '/decisions',
						find: menu('/decisions'),
						title: 'Remember why',
						text: 'Write down the choice and the reason. You can be asked later whether it still holds.',
						picture: { name: 'decision', alt: 'A decision with its reason and the alternatives' }
					}
				]
			},
			{
				id: 'days',
				name: 'Days',
				hint: 'Look back, plan ahead',
				steps: [
					{
						path: '/today',
						find: labelled('Go to a day'),
						title: 'Every day has a page',
						text: 'Go to any day, and what you write there belongs to it.'
					}
				]
			}
		]
	},
	{
		name: 'Find and set up',
		tours: [
			{
				id: 'find',
				name: 'Find anything',
				hint: 'Search and Knowledge',
				steps: [
					{
						path: '/today',
						find: ['[data-tour="search"]'],
						title: 'Search from any page',
						text: 'Press ⌘K, type a word, press Enter.'
					},
					{
						path: '/knowledge',
						find: labelled('Search'),
						title: 'Or look through everything',
						text: 'All you ever wrote, by any word or +tag.'
					},
					{
						path: '/knowledge',
						find: ['main a[href$="/knowledge/ask"]'],
						title: 'Or ask',
						text: 'With your own AI key, your notes answer questions.'
					}
				]
			},
			{
				id: 'settings',
				name: 'Make it yours',
				hint: 'Dark mode, reminders, AI',
				steps: [
					{
						path: '/settings',
						find: labelled('Light or dark'),
						title: 'Light or dark',
						text: 'Or the same as your device.'
					},
					{
						path: '/settings',
						find: ['main a[href*="section=reminders"]'],
						title: 'Get reminded',
						text: 'A short email with what’s due, at the hour you like.'
					},
					{
						path: '/settings',
						find: ['main a[href*="section=data"]'],
						title: 'It’s all yours',
						text: 'Take everything with you, whenever you want.'
					}
				]
			}
		]
	}
];
export const TOURS = TOUR_GROUPS.flatMap((g) => g.tours);
