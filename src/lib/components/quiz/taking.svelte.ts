/** The quiz that's open, from the road or from the moment a stop is reached. */
export const taking = $state({ open: false, stop: null as string | null });

export function takeQuiz(stop: string) {
	taking.stop = stop;
	taking.open = true;
}
