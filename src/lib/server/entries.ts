import db from './db.js';
import type { JournalEntry } from '$lib/types.js';

interface EntryRow {
	id: string;
	date: string;
	created_at: number;
	updated_at: number;
	title: string;
	text: string;
	mood_joy: number;
	mood_energy: number;
	mood_tenderness: number;
	mood_clarity: number;
	mood_hope: number;
	mood_words: string | null;
	color: string | null;
	author: string;
	dna_version: number;
	flower_seed: number;
	flower_name: string;
	tags: string | null;
	weather: string | null;
	images: string | null;
	song: string | null;
	smells: number;
	is_starred: number;
}

function rowToEntry(row: EntryRow): JournalEntry {
	return {
		id: row.id,
		date: row.date,
		createdAt: row.created_at,
		updatedAt: row.updated_at,
		title: row.title,
		text: row.text,
		mood: {
			joy: row.mood_joy,
			energy: row.mood_energy,
			tenderness: row.mood_tenderness,
			clarity: row.mood_clarity,
			hope: row.mood_hope
		},
		moodWords: row.mood_words ? JSON.parse(row.mood_words) : undefined,
		color: row.color ?? undefined,
		author: row.author === 'companion' ? 'companion' : 'owner',
		dnaVersion: row.dna_version || 1,
		flowerSeed: row.flower_seed,
		flowerName: row.flower_name,
		tags: row.tags ? JSON.parse(row.tags) : undefined,
		weather: row.weather ? JSON.parse(row.weather) : undefined,
		images: row.images ? JSON.parse(row.images) : undefined,
		song: row.song ? JSON.parse(row.song) : undefined,
		smells: row.smells || 0,
		isStarred: Boolean(row.is_starred)
	};
}

const stmts = {
	getAll: db.prepare('SELECT * FROM entries ORDER BY date ASC'),
	getById: db.prepare('SELECT * FROM entries WHERE id = ?'),
	// Owner and companion can both plant on one date — prefer the owner's
	// entry, then the earliest, so "today's flower" is deterministic.
	getByDate: db.prepare(`
		SELECT * FROM entries WHERE date = ?
		ORDER BY CASE WHEN author = 'owner' THEN 0 ELSE 1 END, created_at ASC
		LIMIT 1
	`),
	insert: db.prepare(`
		INSERT INTO entries (id, date, created_at, updated_at, title, text,
			mood_joy, mood_energy, mood_tenderness, mood_clarity, mood_hope,
			mood_words, color, author, dna_version,
			flower_seed, flower_name, tags, weather, images, song)
		VALUES (@id, @date, @created_at, @updated_at, @title, @text,
			@mood_joy, @mood_energy, @mood_tenderness, @mood_clarity, @mood_hope,
			@mood_words, @color, @author, @dna_version,
			@flower_seed, @flower_name, @tags, @weather, @images, @song)
	`),
	update: db.prepare(`
		UPDATE entries SET
			date = @date, updated_at = @updated_at, title = @title, text = @text,
			mood_joy = @mood_joy, mood_energy = @mood_energy,
			mood_tenderness = @mood_tenderness, mood_clarity = @mood_clarity,
			mood_hope = @mood_hope, mood_words = @mood_words, color = @color,
			flower_seed = @flower_seed,
			flower_name = @flower_name, tags = @tags, weather = @weather, images = @images,
			song = @song
		WHERE id = @id
	`),
	search: db.prepare(`
		SELECT e.* FROM entries e
		JOIN entries_fts f ON e.id = f.id
		WHERE entries_fts MATCH ?
		ORDER BY rank
		LIMIT 100
	`),
	searchLike: db.prepare(`
		SELECT * FROM entries
		WHERE title LIKE @q ESCAPE '\\' OR text LIKE @q ESCAPE '\\' OR tags LIKE @q ESCAPE '\\'
		ORDER BY date DESC
		LIMIT 100
	`),
	delete: db.prepare('DELETE FROM entries WHERE id = ?'),
	smell: db.prepare('UPDATE entries SET smells = smells + 1 WHERE id = ? RETURNING smells'),
	toggleStar: db.prepare('UPDATE entries SET is_starred = CASE WHEN is_starred = 0 THEN 1 ELSE 0 END WHERE id = ? RETURNING is_starred')
};

export function getAllEntries(): JournalEntry[] {
	return (stmts.getAll.all() as EntryRow[]).map(rowToEntry);
}

export function getEntryById(id: string): JournalEntry | undefined {
	const row = stmts.getById.get(id) as EntryRow | undefined;
	return row ? rowToEntry(row) : undefined;
}

export function getEntryByDate(date: string): JournalEntry | undefined {
	const row = stmts.getByDate.get(date) as EntryRow | undefined;
	return row ? rowToEntry(row) : undefined;
}

function entryToParams(entry: JournalEntry) {
	return {
		id: entry.id,
		date: entry.date,
		created_at: entry.createdAt,
		updated_at: entry.updatedAt,
		title: entry.title,
		text: entry.text,
		mood_joy: entry.mood.joy,
		mood_energy: entry.mood.energy,
		mood_tenderness: entry.mood.tenderness,
		mood_clarity: entry.mood.clarity,
		mood_hope: entry.mood.hope,
		mood_words: entry.moodWords?.length ? JSON.stringify(entry.moodWords) : null,
		color: entry.color ?? null,
		author: entry.author ?? 'owner',
		dna_version: entry.dnaVersion ?? 1,
		flower_seed: entry.flowerSeed,
		flower_name: entry.flowerName,
		tags: entry.tags ? JSON.stringify(entry.tags) : null,
		weather: entry.weather ? JSON.stringify(entry.weather) : null,
		images: entry.images ? JSON.stringify(entry.images) : null,
		song: entry.song ? JSON.stringify(entry.song) : null
	};
}

/** Full-text search over title/text/tags. Word-prefix matching, ranked. */
export function searchEntries(query: string): JournalEntry[] {
	const words = query.split(/[^\p{L}\p{N}]+/u).filter(Boolean).slice(0, 8);
	if (words.length === 0) return [];
	const match = words.map((w) => `"${w.replace(/"/g, '""')}"*`).join(' ');
	const results = (stmts.search.all(match) as EntryRow[]).map(rowToEntry);
	if (results.length > 0) return results;
	// FTS prefix terms only match token starts, which misses words inside
	// unspaced CJK runs (unicode61 indexes a whole run as one token). Fall
	// back to a plain substring scan so those queries still find entries.
	const escaped = query.trim().replace(/[\\%_]/g, (c) => '\\' + c);
	if (!escaped) return [];
	return (stmts.searchLike.all({ q: `%${escaped}%` }) as EntryRow[]).map(rowToEntry);
}

export function createEntry(entry: JournalEntry): JournalEntry {
	stmts.insert.run(entryToParams(entry));
	return entry;
}

export function updateEntry(entry: JournalEntry): JournalEntry {
	stmts.update.run(entryToParams(entry));
	return entry;
}

export function deleteEntry(id: string): boolean {
	const result = stmts.delete.run(id);
	return result.changes > 0;
}

export function smellFlower(id: string): number | null {
	const row = stmts.smell.get(id) as { smells: number } | undefined;
	return row ? row.smells : null;
}

export function toggleStar(id: string): boolean | null {
	const row = stmts.toggleStar.get(id) as { is_starred: number } | undefined;
	return row !== undefined ? Boolean(row.is_starred) : null;
}
