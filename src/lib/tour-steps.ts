// The guided tour (/tour): it walks through the app itself, one part after the other.
// What Sketchroad is good for is another thing, told in tour.ts.

export type TourStep = {
	/** the page it's on */
	path: string;
	/** what to point at: the first of these that can be seen */
	find: string[];
	title: string;
	text: string;
	/** lines written into the box on Today while this step is shown */
	types?: string[];
	/** static/tour/<name>.webp: how the page looks once it's in use */
	picture?: { name: string; alt: string };
};
/** Its line in the menu, or on phones, where the menu is closed, the page's name. */
const menu = (path: string) => [`nav[aria-label="Main"] a[href$="${path}"]`, 'main h1'];

export const TOUR_STEPS: TourStep[] = [
	{
		path: '/today',
		find: ['main [data-tour="write"]'],
		title: 'Everything starts in this box',
		text: 'A plain line is a note. [] in front makes a to-do, ? a question, and @fri gives it a day. Enter saves it.',
		types: [
			'Found a good course on Python',
			'[] Do the first lesson @fri',
			'? Which editor should I use'
		]
	},
	{
		path: '/roadmap/new',
		find: ['main ul', 'main h1'],
		title: 'Draw a road to where you want to go',
		text: 'Pick what it’s for and write over the example, or paste a list and its lines become stops.'
	},
	{
		path: '/roadmap',
		find: menu('/roadmap'),
		title: 'Then walk it, stop by stop',
		text: 'A stop holds its steps, your notes and links. Paste a whole page of documentation and it reads like one. Links open right here where the site allows it.',
		picture: { name: 'road', alt: 'A roadmap partly walked: the stops behind are inked' }
	},
	{
		path: '/import',
		find: menu('/import'),
		title: 'Got a plan from an AI?',
		text: 'Paste the chat. It becomes a road, to-dos or notes, and you check every line before it’s saved.',
		picture: { name: 'sorted', alt: 'A chat sorted into a road' }
	},
	{
		path: '/open-loops',
		find: menu('/open-loops'),
		title: 'Nothing gets lost',
		text: 'Every unfinished to-do and unanswered question waits here, from all your projects.',
		picture: { name: 'loops', alt: 'Open loops: questions waiting for an answer, and to-dos' }
	},
	{
		path: '/projects',
		find: menu('/projects'),
		title: 'A project keeps it together',
		text: 'Its road, its timeline, its questions and what you look up again, in one place.',
		picture: { name: 'project', alt: 'A project with its timeline and next step' }
	},
	{
		path: '/decisions',
		find: menu('/decisions'),
		title: 'Remember why',
		text: 'Write down what you chose and the reason. You can be asked later whether it still holds.',
		picture: { name: 'decision', alt: 'A decision with its reason and the alternatives' }
	},
	{
		path: '/knowledge',
		find: menu('/knowledge'),
		title: 'Find it again',
		text: 'All you ever wrote, by any word or +tag. With your own AI key you can ask it questions.'
	},
	{
		path: '/discover',
		find: ['aside a[href$="/discover"]', 'main h1'],
		title: 'Walk a road somebody else drew',
		text: 'Look through published roads and add one to your own. Yours can be published too.',
		picture: { name: 'explore', alt: 'Explore: cards, each with a small road on it' }
	},
	{
		path: '/today',
		find: ['[data-tour="notes"]'],
		title: 'Sticky notes, on any page',
		text: 'For what has no place yet. They save while you write, and stay where you drag them.'
	},
	{
		path: '/today',
		find: ['[data-tour="search"]'],
		title: 'And this gets you anywhere',
		text: 'Search, or jump to any page. Type /tour here or in the box on Today to see all this again.'
	}
];
