/* small date helpers for the mailbox — all dates are YYYY-MM-DD strings
 * in the owner's timezone; math is done in UTC so no browser tz leaks in. */

function toUtc(date: string): number {
	const [y, m, d] = date.split('-').map(Number);
	return Date.UTC(y, m - 1, d);
}

/** date + n months (day clamped to end of month if it would overflow). */
export function addMonths(date: string, months: number): string {
	const [y, m, d] = date.split('-').map(Number);
	const dt = new Date(Date.UTC(y, m - 1 + months, d));
	if (dt.getUTCDate() !== d) {
		dt.setUTCDate(0);
	}
	return dt.toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
	const [y, m, d] = date.split('-').map(Number);
	return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

/** whole days from `today` until `date` (negative if past). */
export function daysUntil(today: string, date: string): number {
	return Math.round((toUtc(date) - toUtc(today)) / 86_400_000);
}

/** gentle countdown label: 'ready' / 'in 12 days' / 'in 8 months' / 'in 5 years'. */
export function waitLabel(today: string, unlockDate: string): string {
	const days = daysUntil(today, unlockDate);
	if (days <= 0) return 'ready';
	if (days === 1) return 'in 1 day';
	if (days < 62) return `in ${days} days`;
	if (days < 700) {
		const months = Math.round(days / 30.44);
		return months === 1 ? 'in 1 month' : `in ${months} months`;
	}
	const years = Math.round(days / 365.25);
	return years === 1 ? 'in 1 year' : `in ${years} years`;
}

/** 'march 4, 2026' from a YYYY-MM-DD string (lowercase, gentle). */
export function formatDay(date: string): string {
	const [y, m, d] = date.split('-').map(Number);
	return new Date(Date.UTC(y, m - 1, d))
		.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'UTC' })
		.toLowerCase();
}

/** 'march 4, 2026' from an epoch-ms timestamp, in the owner's timezone. */
export function formatStamp(ms: number, tz = 'America/Toronto'): string {
	const opts = { month: 'long', day: 'numeric', year: 'numeric' } as const;
	try {
		return new Date(ms).toLocaleDateString('en-US', { ...opts, timeZone: tz }).toLowerCase();
	} catch {
		return new Date(ms).toLocaleDateString('en-US', opts).toLowerCase();
	}
}
