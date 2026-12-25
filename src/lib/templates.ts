// Starting points for a new project: a next step and a few lines written the
// usual way (see capture/parse.ts). Plain data, so adding one is one entry here.

export type ProjectTemplate = {
	id: string;
	label: string;
	hint: string;
	nextStep: string;
	lines: string;
};

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
	{
		id: 'move',
		label: 'Moving home',
		hint: 'Viewings, the lease, utilities and the move itself',
		nextStep: 'List what matters most in the new place',
		lines: `[] Set a budget and the areas to look in
[] Book viewings
? What notice does the current lease need
[] Get quotes from movers
  Pick a date
  Book the van
[] Move utilities and internet
[] Update my address with the bank, doctor and work`
	},
	{
		id: 'learn',
		label: 'Learning something',
		hint: 'A goal, practice, and a page to fill in for each thing you learn',
		nextStep: 'Write down why I want to learn this',
		lines: `# Goal
What I want to be able to do, and by when.

# Page for one thing I learned +template
Link:
## In my own words
## Example
## What tripped me up

[] Find one good course or book
[] Block practice time in the week
? How will I know I'm getting better
[] Build one small thing with it
[] Redo the first thing I learned, from memory`
	},
	{
		id: 'job',
		label: 'Job search',
		hint: 'CV, applications, interviews and offers',
		nextStep: 'Update my CV',
		lines: `[] Update my CV
[] Update my profile online
[] List ten companies I'd like to work for
[] Ask two people for a referral
? What salary range am I aiming for
# Interview notes
Questions they asked and how it went.`
	},
	{
		id: 'trip',
		label: 'Planning a trip',
		hint: 'Dates, bookings, packing and documents',
		nextStep: 'Pick the dates',
		lines: `[] Pick the dates
[] Book travel
[] Book a place to stay
? Do I need a visa
[] Check my passport expiry
[] Packing list
  Chargers
  Adapters
  Medicines`
	}
];

export const templateById = (id: string | undefined) => PROJECT_TEMPLATES.find((t) => t.id === id);
