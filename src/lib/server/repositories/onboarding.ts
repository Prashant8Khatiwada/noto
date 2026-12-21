import { addEntry } from '#lib/server/repositories/capture.js';
import { createDecision } from '#lib/server/repositories/decisions.js';
import { createLoop } from '#lib/server/repositories/open-loops.js';
import { createThread, updateNextStep } from '#lib/server/repositories/thread.js';

const days = (n: number) => new Date(Date.now() + n * 864e5);

/** Fills a new account with one realistic example project, to show how the pieces fit. */
export async function createExampleProject(userId: string) {
	const project = await createThread(userId, {
		title: 'Example: Move to a new city',
		kind: 'PERSONAL',
		description: 'A sample project to show how Noto works. Edit it or delete it any time.'
	});

	await addEntry(userId, project.id, {
		kind: 'DISCOVERY',
		body: 'Registering an address needs a signed confirmation letter from the landlord. Ask for it at the key handover.'
	});
	await addEntry(userId, project.id, {
		kind: 'NOTE',
		body: 'Viewed 3 flats. The one near the park is quiet but 45 minutes from work.'
	});

	await createLoop(userId, {
		title: 'Book a moving van',
		kind: 'TODO',
		threadId: project.id,
		dueAt: days(3)
	});
	await createLoop(userId, {
		title: 'Does my contract allow remote work in the first month?',
		kind: 'QUESTION',
		threadId: project.id
	});

	await createDecision(userId, {
		title: 'Where to live',
		decision: 'Rent near the office, not near the park',
		reasoning: 'A 10-minute commute beats a quieter street; rent is about the same.',
		context: null,
		alternatives: 'The flat near the park: quieter, but 45 minutes each way.',
		threadId: project.id,
		revisitAt: days(90)
	});

	await updateNextStep(userId, project.id, 'Email the landlord to confirm the move-in date');
	return project;
}
