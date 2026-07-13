import { env } from '$env/dynamic/public';

/**
 * Today's date (YYYY-MM-DD) in the owner's timezone. Single source of truth —
 * the mailbox page and the letter-open endpoint must always agree on "today",
 * or a letter could look ready while opening it still returns 403.
 */
export function todayInOwnerTimezone(): string {
	const tz = env.PUBLIC_OWNER_TIMEZONE || 'America/Toronto';
	try {
		return new Date().toLocaleDateString('en-CA', { timeZone: tz });
	} catch {
		return new Date().toISOString().slice(0, 10);
	}
}
