import { describe, it, expect, vi } from 'vitest';
import Database from 'better-sqlite3';
import { migrations, runMigrations, LATEST_VERSION } from '$lib/server/migrations.js';

function columnNames(db: Database.Database, table: string): string[] {
	return (db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name);
}

describe('migrations', () => {
	it('brings a fresh database to the latest version', () => {
		const db = new Database(':memory:');
		const applied = runMigrations(db);
		expect(applied).toBe(migrations.length);
		expect(db.pragma('user_version', { simple: true })).toBe(LATEST_VERSION);
		expect(columnNames(db, 'entries')).toContain('is_starred');
		expect(columnNames(db, 'sessions')).toContain('token');
	});

	it('upgrades a pre-versioning hikari 1 database without losing rows', () => {
		const db = new Database(':memory:');
		// Original launch-day schema: no title/weather/images/song/smells/is_starred
		db.exec(`
			CREATE TABLE entries (
				id TEXT PRIMARY KEY, date TEXT NOT NULL,
				created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL,
				text TEXT NOT NULL,
				mood_joy REAL NOT NULL, mood_energy REAL NOT NULL,
				mood_tenderness REAL NOT NULL, mood_clarity REAL NOT NULL, mood_hope REAL NOT NULL,
				flower_seed INTEGER NOT NULL, flower_name TEXT NOT NULL, tags TEXT
			);
			INSERT INTO entries VALUES ('e1','2024-03-01',1,1,'first flower',0.5,0.5,0.5,0.5,0.5,42,'quiet aster',NULL);
		`);
		runMigrations(db);
		expect(db.pragma('user_version', { simple: true })).toBe(LATEST_VERSION);
		const cols = columnNames(db, 'entries');
		for (const c of ['title', 'weather', 'images', 'song', 'smells', 'is_starred']) {
			expect(cols).toContain(c);
		}
		const row = db.prepare('SELECT * FROM entries WHERE id = ?').get('e1') as Record<string, unknown>;
		expect(row.text).toBe('first flower');
		expect(row.smells).toBe(0);
	});

	it('is idempotent and skips the backup hook when nothing is pending', () => {
		const db = new Database(':memory:');
		runMigrations(db);
		const hook = vi.fn();
		expect(runMigrations(db, hook)).toBe(0);
		expect(hook).not.toHaveBeenCalled();
	});

	it('invokes the backup hook before applying pending migrations', () => {
		const db = new Database(':memory:');
		const hook = vi.fn();
		runMigrations(db, hook);
		expect(hook).toHaveBeenCalledOnce();
	});

	it('has strictly increasing, unique versions', () => {
		const versions = migrations.map((m) => m.version);
		expect(versions).toEqual([...versions].sort((a, b) => a - b));
		expect(new Set(versions).size).toBe(versions.length);
	});
});
