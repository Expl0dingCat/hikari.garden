import db from './db.js';
import type { Collection } from '$lib/types.js';

interface CollectionRow {
	id: string;
	name: string;
	description: string | null;
	created_at: number;
	sort: number;
}

const stmts = {
	insert: db.prepare(
		'INSERT INTO collections (id, name, description, created_at, sort) VALUES (?, ?, ?, ?, ?)'
	),
	all: db.prepare('SELECT * FROM collections ORDER BY sort ASC, created_at ASC'),
	byId: db.prepare('SELECT * FROM collections WHERE id = ?'),
	update: db.prepare('UPDATE collections SET name = @name, description = @description, sort = @sort WHERE id = @id'),
	delete: db.prepare('DELETE FROM collections WHERE id = ?'),
	entriesFor: db.prepare('SELECT entry_id FROM collection_entries WHERE collection_id = ? ORDER BY added_at ASC'),
	addEntry: db.prepare('INSERT OR IGNORE INTO collection_entries (collection_id, entry_id, added_at) VALUES (?, ?, ?)'),
	removeEntry: db.prepare('DELETE FROM collection_entries WHERE collection_id = ? AND entry_id = ?'),
	collectionsForEntry: db.prepare('SELECT collection_id FROM collection_entries WHERE entry_id = ?')
};

function rowToCollection(row: CollectionRow): Collection {
	return {
		id: row.id,
		name: row.name,
		description: row.description ?? undefined,
		createdAt: row.created_at,
		sort: row.sort,
		entryIds: (stmts.entriesFor.all(row.id) as { entry_id: string }[]).map((r) => r.entry_id)
	};
}

export function createCollection(name: string, description?: string): Collection {
	const id = crypto.randomUUID();
	const now = Date.now();
	stmts.insert.run(id, name, description ?? null, now, 0);
	return { id, name, description, createdAt: now, sort: 0, entryIds: [] };
}

export function getCollections(): Collection[] {
	return (stmts.all.all() as CollectionRow[]).map(rowToCollection);
}

export function getCollection(id: string): Collection | undefined {
	const row = stmts.byId.get(id) as CollectionRow | undefined;
	return row ? rowToCollection(row) : undefined;
}

export function updateCollection(
	id: string,
	patch: { name?: string; description?: string | null; sort?: number }
): Collection | undefined {
	const existing = stmts.byId.get(id) as CollectionRow | undefined;
	if (!existing) return undefined;
	stmts.update.run({
		id,
		name: patch.name ?? existing.name,
		description: patch.description === undefined ? existing.description : patch.description,
		sort: patch.sort ?? existing.sort
	});
	return getCollection(id);
}

export function deleteCollection(id: string): boolean {
	return stmts.delete.run(id).changes > 0;
}

export function addEntryToCollection(collectionId: string, entryId: string): boolean {
	return stmts.addEntry.run(collectionId, entryId, Date.now()).changes > 0;
}

export function removeEntryFromCollection(collectionId: string, entryId: string): boolean {
	return stmts.removeEntry.run(collectionId, entryId).changes > 0;
}

export function getCollectionIdsForEntry(entryId: string): string[] {
	return (stmts.collectionsForEntry.all(entryId) as { collection_id: string }[]).map(
		(r) => r.collection_id
	);
}
