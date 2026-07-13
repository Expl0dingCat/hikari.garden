import type { PageServerLoad } from './$types.js';
import { getCollections } from '$lib/server/collections.js';
import { getAllEntries } from '$lib/server/entries.js';
import type { JournalEntry } from '$lib/types.js';

/** slim shape for the picker + shelf thumbnails — no entry text leaves the server */
function slim(e: JournalEntry) {
	return {
		id: e.id,
		title: e.title,
		date: e.date,
		mood: e.mood,
		flowerSeed: e.flowerSeed,
		flowerName: e.flowerName
	};
}

export type SlimEntry = ReturnType<typeof slim>;

export const load: PageServerLoad = async ({ locals }) => {
	const entries = [...getAllEntries()].sort((a, b) => b.date.localeCompare(a.date));
	return {
		collections: getCollections(),
		starred: entries.filter((e) => e.isStarred).map(slim),
		entries: entries.map(slim),
		isAdmin: locals.isAdmin
	};
};
