import type { Database } from 'better-sqlite3';

export interface Migration {
	version: number;
	name: string;
	up: (db: Database) => void;
}

/**
 * Numbered schema migrations. Rules:
 * - NEVER edit or remove an existing migration — append a new one.
 * - Each migration must be additive or backfill data; a flower is never lost.
 * - The runner backs up the database file before applying anything.
 */
export const migrations: Migration[] = [
	{
		version: 1,
		name: 'baseline',
		up(db) {
			// Full v1 schema for fresh databases…
			db.exec(`
				CREATE TABLE IF NOT EXISTS entries (
					id TEXT PRIMARY KEY,
					date TEXT NOT NULL,
					created_at INTEGER NOT NULL,
					updated_at INTEGER NOT NULL,
					text TEXT NOT NULL,
					mood_joy REAL NOT NULL,
					mood_energy REAL NOT NULL,
					mood_tenderness REAL NOT NULL,
					mood_clarity REAL NOT NULL,
					mood_hope REAL NOT NULL,
					flower_seed INTEGER NOT NULL,
					flower_name TEXT NOT NULL,
					tags TEXT,
					title TEXT,
					weather TEXT,
					images TEXT,
					song TEXT,
					smells INTEGER NOT NULL DEFAULT 0,
					is_starred INTEGER NOT NULL DEFAULT 0
				);

				CREATE TABLE IF NOT EXISTS sessions (
					token TEXT PRIMARY KEY,
					created_at INTEGER NOT NULL,
					expires_at INTEGER NOT NULL
				);
			`);

			// …and the ad-hoc ALTERs hikari 1 applied over time, for databases
			// that predate versioned migrations (their user_version is 0 but
			// the entries table already exists in some older shape).
			const cols = (db.prepare('PRAGMA table_info(entries)').all() as { name: string }[]).map(
				(c) => c.name
			);
			const addColumn = (name: string, ddl: string) => {
				if (!cols.includes(name)) db.exec(`ALTER TABLE entries ADD COLUMN ${ddl}`);
			};
			addColumn('title', 'title TEXT');
			addColumn('weather', 'weather TEXT');
			addColumn('images', 'images TEXT');
			addColumn('song', 'song TEXT');
			addColumn('smells', 'smells INTEGER NOT NULL DEFAULT 0');
			addColumn('is_starred', 'is_starred INTEGER NOT NULL DEFAULT 0');
		}
	},
	{
		version: 2,
		name: 'entry-date-index',
		up(db) {
			db.exec('CREATE INDEX IF NOT EXISTS idx_entries_date ON entries(date)');
		}
	},
	{
		version: 3,
		name: 'emotion-columns',
		up(db) {
			// mood_words: JSON array of chosen emotion words; color: owner-picked
			// "color of the day"; author: 'owner' | 'companion' (two-person garden)
			db.exec(`
				ALTER TABLE entries ADD COLUMN mood_words TEXT;
				ALTER TABLE entries ADD COLUMN color TEXT;
				ALTER TABLE entries ADD COLUMN author TEXT NOT NULL DEFAULT 'owner';
			`);
		}
	},
	{
		version: 4,
		name: 'attachments',
		up(db) {
			// New attachment kinds (voice, doodle, gratitude). Images stay on
			// entries.images — existing gardens keep working untouched.
			db.exec(`
				CREATE TABLE attachments (
					id TEXT PRIMARY KEY,
					entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
					kind TEXT NOT NULL,
					filename TEXT,
					meta TEXT,
					created_at INTEGER NOT NULL
				);
				CREATE INDEX idx_attachments_entry ON attachments(entry_id);
			`);
		}
	},
	{
		version: 5,
		name: 'full-text-search',
		up(db) {
			db.exec(`
				CREATE VIRTUAL TABLE entries_fts USING fts5(title, text, tags, content='entries', content_rowid='rowid');
				CREATE TRIGGER entries_fts_ai AFTER INSERT ON entries BEGIN
					INSERT INTO entries_fts(rowid, title, text, tags) VALUES (new.rowid, new.title, new.text, new.tags);
				END;
				CREATE TRIGGER entries_fts_ad AFTER DELETE ON entries BEGIN
					INSERT INTO entries_fts(entries_fts, rowid, title, text, tags) VALUES ('delete', old.rowid, old.title, old.text, old.tags);
				END;
				CREATE TRIGGER entries_fts_au AFTER UPDATE ON entries BEGIN
					INSERT INTO entries_fts(entries_fts, rowid, title, text, tags) VALUES ('delete', old.rowid, old.title, old.text, old.tags);
					INSERT INTO entries_fts(rowid, title, text, tags) VALUES (new.rowid, new.title, new.text, new.tags);
				END;
				INSERT INTO entries_fts(rowid, title, text, tags) SELECT rowid, title, text, tags FROM entries;
			`);
		}
	},
	{
		version: 6,
		name: 'collections',
		up(db) {
			db.exec(`
				CREATE TABLE collections (
					id TEXT PRIMARY KEY,
					name TEXT NOT NULL,
					description TEXT,
					created_at INTEGER NOT NULL,
					sort INTEGER NOT NULL DEFAULT 0
				);
				CREATE TABLE collection_entries (
					collection_id TEXT NOT NULL REFERENCES collections(id) ON DELETE CASCADE,
					entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
					added_at INTEGER NOT NULL,
					PRIMARY KEY (collection_id, entry_id)
				);
			`);
		}
	},
	{
		version: 7,
		name: 'letters',
		up(db) {
			// Time capsules — sealed until unlock_date, opened_at set on first read
			db.exec(`
				CREATE TABLE letters (
					id TEXT PRIMARY KEY,
					entry_id TEXT REFERENCES entries(id) ON DELETE SET NULL,
					body TEXT NOT NULL,
					unlock_date TEXT NOT NULL,
					created_at INTEGER NOT NULL,
					opened_at INTEGER
				);
			`);
		}
	},
	{
		version: 8,
		name: 'dew-gifts',
		up(db) {
			// Anonymous visitor dewdrops; one per visitor per flower
			db.exec(`
				CREATE TABLE dew_gifts (
					id TEXT PRIMARY KEY,
					entry_id TEXT NOT NULL REFERENCES entries(id) ON DELETE CASCADE,
					created_at INTEGER NOT NULL,
					ip_hash TEXT NOT NULL
				);
				CREATE UNIQUE INDEX idx_dew_unique ON dew_gifts(entry_id, ip_hash);
			`);
		}
	},
	{
		version: 9,
		name: 'dna-version',
		up(db) {
			// v1 flowers render pixel-identical forever; entries planted in
			// hikari 2 (dna_version 2) unlock growth, hybrids, and mutations
			db.exec("ALTER TABLE entries ADD COLUMN dna_version INTEGER NOT NULL DEFAULT 1");
		}
	},
	{
		version: 10,
		name: 'session-roles',
		up(db) {
			// 'owner' | 'companion' — the two-person garden
			db.exec("ALTER TABLE sessions ADD COLUMN role TEXT NOT NULL DEFAULT 'owner'");
		}
	},
	{
		version: 11,
		name: 'fts-stable-id',
		up(db) {
			// entries has a TEXT PRIMARY KEY, so its implicit rowid is not
			// guaranteed stable (VACUUM may renumber it) — the v5 external-content
			// index could silently point FTS rows at the wrong entries. Rebuild
			// the index keyed on the stable entry id instead.
			db.exec(`
				DROP TRIGGER IF EXISTS entries_fts_ai;
				DROP TRIGGER IF EXISTS entries_fts_ad;
				DROP TRIGGER IF EXISTS entries_fts_au;
				DROP TABLE IF EXISTS entries_fts;
				CREATE VIRTUAL TABLE entries_fts USING fts5(id UNINDEXED, title, text, tags);
				CREATE TRIGGER entries_fts_ai AFTER INSERT ON entries BEGIN
					INSERT INTO entries_fts(id, title, text, tags) VALUES (new.id, new.title, new.text, new.tags);
				END;
				CREATE TRIGGER entries_fts_ad AFTER DELETE ON entries BEGIN
					DELETE FROM entries_fts WHERE id = old.id;
				END;
				CREATE TRIGGER entries_fts_au AFTER UPDATE ON entries BEGIN
					DELETE FROM entries_fts WHERE id = old.id;
					INSERT INTO entries_fts(id, title, text, tags) VALUES (new.id, new.title, new.text, new.tags);
				END;
				INSERT INTO entries_fts(id, title, text, tags) SELECT id, title, text, tags FROM entries;
			`);
		}
	}
];

export const LATEST_VERSION = migrations[migrations.length - 1].version;

export function runMigrations(db: Database, onBeforeMigrate?: () => void): number {
	const current = db.pragma('user_version', { simple: true }) as number;
	const pending = migrations.filter((m) => m.version > current);
	if (pending.length === 0) return 0;

	onBeforeMigrate?.();

	for (const migration of pending) {
		const apply = db.transaction(() => {
			migration.up(db);
			db.pragma(`user_version = ${migration.version}`);
		});
		apply();
	}
	return pending.length;
}
