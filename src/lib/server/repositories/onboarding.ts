import { captureItems } from '#lib/server/repositories/items.js';
import { createDecision } from '#lib/server/repositories/decisions.js';
import { createThread, updateNextStep } from '#lib/server/repositories/thread.js';
import { parseCapture } from '#lib/capture/parse.js';
import { addDays, type Day } from '#lib/utils/day.js';

const days = (n: number) => new Date(Date.now() + n * 864e5);

/**
 * Fills a new account with one realistic example project, to show how the
 * pieces fit. It's written in capture-bar syntax on purpose: the same lines
 * the user could type themselves.
 */
export async function createExampleProject(userId: string, today: Day) {
	const project = await createThread(userId, {
		title: 'Example: Move to a new city',
		kind: 'PERSONAL',
		description: 'A sample project to show how Sketchroad works. Edit it or delete it any time.'
	});

	const lines = [
		`Registering an address needs a signed confirmation letter from the landlord. Ask for it at the key handover. @${addDays(today, -2)}`,
		`Viewed 3 flats. The one near the park is quiet but 45 minutes from work. @${addDays(today, -1)}`,
		`[] Book a moving van @${addDays(today, 3)}`,
		'[] Documents for the address registration',
		'  passport',
		'  signed rental contract',
		"  landlord's confirmation letter",
		'? Does my contract allow remote work in the first month?'
	];
	await captureItems(userId, parseCapture(lines.join('\n'), today), today, project.id);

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
