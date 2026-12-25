// Roads to begin from: short, and each different, to show what a road can hold.
// Everything in them is meant to be written over.
import type { CategoryId } from './categories.js';
import { newPart, newStop, type DraftStop, type Part } from './road-draft.js';

const todo = (title: string, note = ''): Part => newPart({ title, note });
const ask = (title: string): Part => newPart({ kind: 'QUESTION', title });
const pick = (title: string, ...options: string[]): Part[] => [
	newPart({ kind: 'CHOICE', title }),
	...options.map((o) => newPart({ level: 2, title: o }))
];
const at = (label: string, title: string, icon = '', note = '', parts: Part[] = []) =>
	newStop({ label, title, icon, note, parts });

export type RoadStart = {
	name: string;
	hint: string;
	/** what to write as its name */
	example: string;
	/** what it's filed under to begin with */
	category: CategoryId;
	stops: () => DraftStop[];
};

export const ROAD_STARTS: Record<string, RoadStart> = {
	learn: {
		name: 'Learn something',
		category: 'learning',
		hint: 'Topics, links and practice, from the basics to building something',
		example: 'Learn system design',
		stops: () => [
			at('', 'The basics', 'book', 'What it is, in your own words, and why you want it.', [
				todo('Read one good introduction'),
				todo('Explain it to someone')
			]),
			at('', 'Practise', 'study', '', [
				todo('Ten small exercises'),
				ask('What do I keep getting wrong?')
			]),
			at(
				'',
				'Build something small',
				'build',
				'',
				pick('Build one of these', 'A copy of something you like', 'A tool you need')
			),
			at('', 'Show it', 'talk', 'Where people can see it, and what they said.')
		]
	},
	trip: {
		name: 'Go somewhere',
		category: 'travel',
		hint: 'Day by day: places, pictures, bookings, where to sleep',
		example: 'Nine days in Mustang',
		stops: () => [
			at('Before', 'Book and pack', 'plane', '', [
				todo('Tickets'),
				todo('Permits and insurance'),
				ask('What will the weather be like?')
			]),
			at(
				'Day 1',
				'Arrive',
				'place',
				'How to get from the airport, and one thing worth seeing.',
				pick('Sleep at one of these', 'Close to the station', 'With a view')
			),
			at('Day 2', 'The long walk', 'mountain', 'Drop a map or a picture in here.'),
			at('Day 3', 'Eat and go home', 'food')
		]
	},
	make: {
		name: 'Make something',
		category: 'making',
		hint: 'An app, a film, a shop: now, next and later',
		example: 'A booking app for salons',
		stops: () => [
			at(
				'Now',
				'The smallest one that works',
				'build',
				'**Who it’s for**, and what they do today without it.',
				[todo('Sketch it'), todo('Make the one thing it has to do')]
			),
			at('Next', 'Five people try it', 'people', '', [ask('What confused them?')]),
			at(
				'Later',
				'Out in the world',
				'launch',
				'',
				pick('Tell people through', 'A short video', 'A post', 'Friends of friends')
			),
			at('Some day', 'What it could become', 'idea', 'Dreams go here. Nothing to tick.')
		]
	},
	habit: {
		name: 'Keep at it',
		category: 'health',
		hint: 'A challenge or a habit, week by week, a little harder each time',
		example: 'Run five kilometres',
		stops: () => [
			at('Week 1', 'Just show up', 'health', 'So easy that you can’t say no.', [
				todo('Three times this week')
			]),
			at('Week 2', 'A little more', 'write', '', [
				todo('Four times'),
				todo('Write down how it felt')
			]),
			at('Week 3', 'The hard week', 'mountain', 'What to do on the day you don’t feel like it.'),
			at('Week 4', 'The real thing', 'trophy', '', [todo('Do it once, all of it')])
		]
	},
	day: {
		name: 'Get ready for a big day',
		category: 'life',
		hint: 'A wedding, an exam, a move, a launch: everything before it',
		example: 'Moving to the new flat',
		stops: () => [
			at('A month before', 'Decide', 'write', '', [
				ask('Who has to know?'),
				ask('What does it cost?')
			]),
			at('A week before', 'Get it together', 'work', '', [
				todo('Make the calls'),
				todo('Buy what’s missing')
			]),
			at('The day before', 'Rest', 'home', 'What’s already done, so you can sleep.'),
			at('The day', 'It’s here', 'party')
		]
	},
	list: {
		name: 'Read, watch, listen',
		category: 'life',
		hint: 'Books, films and videos in a good order, and what you thought',
		example: 'Films to understand Kurosawa',
		stops: () => [
			at('Start with', 'The easy way in', 'watch', 'Why this one first.'),
			at('Then', 'The famous one', 'star', 'What everybody quotes. What you thought.'),
			at(
				'If you liked it',
				'One step further',
				'book',
				'',
				pick('One of these is enough', 'The long one', 'The strange one')
			)
		]
	},
	story: {
		name: 'Tell a story',
		category: 'life',
		hint: 'How something came about: years, turning points, pictures',
		example: 'How we started the shop',
		stops: () => [
			at('2019', 'How it began', 'idea', 'Where you were, and what bothered you.'),
			at('2021', 'It nearly ended', 'talk', 'What went wrong, and who helped.'),
			at('2024', 'The turning point', 'star', 'A picture says more here.'),
			at('Today', 'Where it is now', 'heart')
		]
	}
};
