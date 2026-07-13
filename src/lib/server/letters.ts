import db from './db.js';
import type { Letter } from '$lib/types.js';

interface LetterRow {
	id: string;
	entry_id: string | null;
	body: string;
	unlock_date: string;
	created_at: number;
	opened_at: number | null;
}

const stmts = {
	insert: db.prepare(
		'INSERT INTO letters (id, entry_id, body, unlock_date, created_at, opened_at) VALUES (?, ?, ?, ?, ?, NULL)'
	),
	all: db.prepare('SELECT * FROM letters ORDER BY unlock_date ASC'),
	byId: db.prepare('SELECT * FROM letters WHERE id = ?'),
	byEntry: db.prepare('SELECT * FROM letters WHERE entry_id = ?'),
	open: db.prepare('UPDATE letters SET opened_at = ? WHERE id = ? AND opened_at IS NULL'),
	delete: db.prepare('DELETE FROM letters WHERE id = ?')
};

function rowToLetter(row: LetterRow, includeBody: boolean): Letter {
	return {
		id: row.id,
		entryId: row.entry_id ?? undefined,
		// Sealed letters never leak their body — not even to the owner's list view
		body: includeBody ? row.body : '',
		unlockDate: row.unlock_date,
		createdAt: row.created_at,
		openedAt: row.opened_at ?? undefined
	};
}

export function isUnlocked(letter: { unlockDate: string }, today: string): boolean {
	return letter.unlockDate <= today;
}

export function createLetter(body: string, unlockDate: string, entryId?: string): Letter {
	const id = crypto.randomUUID();
	const now = Date.now();
	stmts.insert.run(id, entryId ?? null, body, unlockDate, now);
	return { id, entryId, body, unlockDate, createdAt: now };
}

/** List letters; body included only for letters already opened. */
export function getLetters(): Letter[] {
	return (stmts.all.all() as LetterRow[]).map((r) => rowToLetter(r, r.opened_at !== null));
}

export function getLetterForEntry(entryId: string): Letter | undefined {
	const row = stmts.byEntry.get(entryId) as LetterRow | undefined;
	return row ? rowToLetter(row, row.opened_at !== null) : undefined;
}

/**
 * Open a letter: only allowed once its unlock date has arrived (compared as
 * YYYY-MM-DD strings against the given "today"). Returns the full letter, or
 * null if missing, or 'sealed' if not yet unlockable.
 */
export function openLetter(id: string, today: string): Letter | 'sealed' | null {
	const row = stmts.byId.get(id) as LetterRow | undefined;
	if (!row) return null;
	if (!isUnlocked({ unlockDate: row.unlock_date }, today)) return 'sealed';
	if (row.opened_at === null) {
		stmts.open.run(Date.now(), id);
		row.opened_at = Date.now();
	}
	return rowToLetter(row, true);
}

export function deleteLetter(id: string): boolean {
	return stmts.delete.run(id).changes > 0;
}

/** Sealed letters whose day has arrived — powers the mailbox badge. */
export function countReadyLetters(today: string): number {
	return (stmts.all.all() as LetterRow[]).filter(
		(r) => r.opened_at === null && r.unlock_date <= today
	).length;
}
