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
