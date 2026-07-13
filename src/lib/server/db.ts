import Database from 'better-sqlite3';
import { copyFileSync, existsSync, mkdirSync, readdirSync, statSync, unlinkSync } from 'fs';
import { basename, resolve } from 'path';
import { runMigrations } from './migrations.js';

const KEEP_BACKUPS = 10;

/**
 * Open (or create) a hikari database and bring it to the latest schema
 * version. If migrations are pending on an existing database, a timestamped
 * backup copy is written to <dir>/backups/ first.
 */
export function openDatabase(dbPath: string): Database.Database {
	const isFile = dbPath !== ':memory:';
	const existedBefore = isFile && existsSync(dbPath);
	if (isFile) mkdirSync(resolve(dbPath, '..'), { recursive: true });

	const db = new Database(dbPath);
	db.pragma('journal_mode = WAL');
	db.pragma('foreign_keys = ON');

	runMigrations(db, () => {
		if (!existedBefore) return;
		const backupDir = resolve(dbPath, '..', 'backups');
		mkdirSync(backupDir, { recursive: true });
		// Flush the WAL so the bare file copy is complete and consistent
		db.pragma('wal_checkpoint(TRUNCATE)');
		const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
		copyFileSync(dbPath, resolve(backupDir, `${basename(dbPath)}.${stamp}.bak`));
		pruneBackups(backupDir);
	});

	return db;
}

function pruneBackups(backupDir: string) {
	const backups = readdirSync(backupDir)
		.filter((f) => f.endsWith('.bak'))
		.map((f) => resolve(backupDir, f))
		.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
	for (const old of backups.slice(KEEP_BACKUPS)) unlinkSync(old);
}

const DB_PATH = process.env.HIKARI_DB_PATH ?? resolve('data/entries.db');

const db = openDatabase(DB_PATH);

export default db;
