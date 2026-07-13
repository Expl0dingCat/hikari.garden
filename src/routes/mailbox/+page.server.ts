import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types.js';
import { getLetters } from '$lib/server/letters.js';
import { getEntryByDate } from '$lib/server/entries.js';
import { todayInOwnerTimezone } from '$lib/server/today.js';

// The mailbox is the gardener's alone — visitors are gently sent home.
export const load: PageServerLoad = ({ locals }) => {
	if (!locals.isAdmin) {
		redirect(302, '/');
	}
	const today = todayInOwnerTimezone();
	const todayEntry = getEntryByDate(today);
	return {
		// Sealed letters arrive with body '' — the server withholds them until opened
		letters: getLetters(),
		today,
		todayEntry: todayEntry ? { id: todayEntry.id, title: todayEntry.title } : null
	};
};
