// What can be drawn in a stop's ring instead of its number. Only names here, so the
// server can check them; the pictures are in components/roadmap/RoadIcon.svelte.
export const ROAD_ICONS = [
	['flag', 'Flag'],
	['star', 'Star'],
	['heart', 'Heart'],
	['idea', 'Idea'],
	['book', 'Book'],
	['study', 'Study'],
	['code', 'Code'],
	['build', 'Build'],
	['write', 'Write'],
	['art', 'Art'],
	['music', 'Music'],
	['camera', 'Camera'],
	['watch', 'Watch'],
	['talk', 'Talk'],
	['people', 'People'],
	['work', 'Work'],
	['money', 'Money'],
	['health', 'Exercise'],
	['food', 'Food'],
	['home', 'Home'],
	['plane', 'Flight'],
	['mountain', 'Mountain'],
	['place', 'Place'],
	['launch', 'Launch'],
	['party', 'Party'],
	['trophy', 'Trophy']
] as const;
export type RoadIconName = (typeof ROAD_ICONS)[number][0];

export const isRoadIcon = (v: string | undefined): v is RoadIconName =>
	ROAD_ICONS.some(([name]) => name === v);

// Words that say what a stop is about. The first that fits wins, so the special ones
// ("music video") come before the usual ones ("make").
const WORDS: [RoadIconName, RegExp][] = [
	['plane', /flight|fly|airport|plane|tickets?|travel|trip|visa|passport/],
	['mountain', /mountain|hik(e|ing)|trek(king)?|climb(ing)?|summit|peak|trail/],
	['food', /food|eat|cook(ing)?|dinner|lunch|breakfast|restaurant|recipe|bake|baking|meal/],
	['home', /home|house|flat|apartment|hotel|hostel|sleep|move in|rest|rent/],
	['place', /arrive|arrival|city|town|visit|beach|museum|station|map|explore/],
	['health', /run(ning)?|gym|workout|exercise|train(ing)?|swim(ming)?|yoga|marathon|bike|walk/],
	['music', /music|songs?|guitar|piano|sing(ing)?|album|podcast|listen/],
	['camera', /photos?|pictures?|camera|shoot|film(ing)?/],
	['watch', /watch|videos?|movies?|episode|lectures?|youtube/],
	[
		'code',
		/code|coding|programming|api|javascript|typescript|python|html|css|sql|git|backend|frontend|database/
	],
	['launch', /launch|ship|release|deploy|publish|go live/],
	['money', /money|budget|pay(ment)?|sav(e|ings?)|price|cost|salary|bank|fund(ing)?|sell/],
	['book', /books?|read(ing)?|chapter|basics|introduction|theory/],
	['study', /learn(ing)?|study|course|class|exams?|practi[sc]e|school|university|lesson/],
	['write', /writ(e|ing)|draft|essay|blog|notes?|plan(ning)?|outline|list/],
	['art', /design|draw(ing)?|paint(ing)?|sketch|logo|art|colou?rs?/],
	['talk', /talk|call|interview|speak|ask|present(ation)?|feedback|meet(ing)?/],
	['people', /people|team|friends?|family|users?|customers?|community|hire/],
	['work', /work|job|office|career|apply|internship|resume|cv|pack(ing)?/],
	['party', /party|celebrat(e|ion)|birthday|wedding/],
	['trophy', /win|finish|goal|race|competition|certificate|graduate/],
	['heart', /love|thank|gratitude|health/],
	['idea', /ideas?|think|brainstorm|dream|decide|research/],
	['build', /build(ing)?|make|making|create|prototype|project|fix|install|set ?up/],
	['star', /favou?rite|best|highlight/]
];
const TESTS = WORDS.map(
	([name, words]) =>
		[name, new RegExp(`(?<![\\p{L}])(?:${words.source})(?![\\p{L}])`, 'iu')] as const
);

/** The picture that goes with a stop's name: "Flight to Pokhara" is a plane. '' if none does. */
export const iconFor = (title: string): RoadIconName | '' =>
	TESTS.find(([, words]) => words.test(title))?.[0] ?? '';
