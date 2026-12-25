import { error } from '@sveltejs/kit';
import { tourOf } from '#lib/tour.js';
import type { PageLoad } from './$types';

export const load: PageLoad = ({ params }) => {
	const tour = tourOf(params.use);
	if (!tour) error(404, 'There’s no such page in the tour');
	return { tour };
};
