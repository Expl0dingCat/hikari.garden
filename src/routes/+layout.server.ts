import type { LayoutServerLoad } from './$types.js';
import { countReadyLetters } from '$lib/server/letters.js';
import { todayInOwnerTimezone } from '$lib/server/today.js';

export const load: LayoutServerLoad = async ({ locals }) => {
	return {
		isAdmin: locals.isAdmin,
		role: locals.role,
		readyLetters: locals.isAdmin ? countReadyLetters(todayInOwnerTimezone()) : 0
	};
};
