import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types.js';
import { getAllEntries } from '$lib/server/entries.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Shift a YYYY-MM-DD string by whole days (UTC math, no timezone drift). */
function shiftDate(date: string, days: number): string {
	const d = new Date(date + 'T00:00:00Z');
	d.setUTCDate(d.getUTCDate() + days);
	return d.toISOString().slice(0, 10);
}

/**
 * GET /api/entries/on-this-day?date=YYYY-MM-DD
 * Entries from earlier years whose month-day falls within ±1 day of the
 * given date (month boundaries handled by plain date math). Public.
 */
export const GET: RequestHandler = async ({ url }) => {
	const date = url.searchParams.get('date') ?? '';
	if (!DATE_RE.test(date) || isNaN(new Date(date + 'T00:00:00Z').getTime())) {
		return json({ error: 'date must be a valid YYYY-MM-DD' }, { status: 400 });
	}

	// The three acceptable windows: yesterday, today, tomorrow — kept as FULL
	// dates so the year test survives the Dec 31 / Jan 1 boundary. An entry
	// matches a window slot only if it shares its month-day AND is from an
	// earlier year than that slot (not merely the request's calendar year —
	// otherwise Jan 1 would echo literally yesterday's Dec 31 entry, and
	// Dec 31 could never echo the adjacent Jan 1).
	const windows = [shiftDate(date, -1), date, shiftDate(date, 1)];

	const echoes = getAllEntries().filter((e) =>
		windows.some(
			(w) => e.date.slice(5) === w.slice(5) && Number(e.date.slice(0, 4)) < Number(w.slice(0, 4))
		)
	);

	return json({ echoes });
};
