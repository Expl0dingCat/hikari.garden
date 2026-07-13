import db from './db.js';

/**
 * Gift a dewdrop to a flower. Each visitor (ip hash) can gift at most one
 * dewdrop per entry; repeats are quietly ignored.
 */
export function giftDew(entryId: string, ipHash: string): { gifted: boolean; count: number } {
	const result = db
		.prepare(
			'INSERT OR IGNORE INTO dew_gifts (id, entry_id, created_at, ip_hash) VALUES (?, ?, ?, ?)'
		)
		.run(crypto.randomUUID(), entryId, Date.now(), ipHash);
	return { gifted: result.changes > 0, count: getDewCount(entryId) };
}

export function getDewCount(entryId: string): number {
	const row = db
		.prepare('SELECT COUNT(*) AS count FROM dew_gifts WHERE entry_id = ?')
		.get(entryId) as { count: number };
	return row.count;
}

/** Batch dew counts for many entries in a single query. */
export function getDewCounts(entryIds: string[]): Map<string, number> {
	const counts = new Map<string, number>();
	if (entryIds.length === 0) return counts;
	const placeholders = entryIds.map(() => '?').join(', ');
	const rows = db
		.prepare(
			`SELECT entry_id, COUNT(*) AS count FROM dew_gifts WHERE entry_id IN (${placeholders}) GROUP BY entry_id`
		)
		.all(...entryIds) as { entry_id: string; count: number }[];
	for (const row of rows) counts.set(row.entry_id, row.count);
	return counts;
}
