import db from './db.js';
import type { Attachment, AttachmentKind } from '$lib/types.js';

interface AttachmentRow {
	id: string;
	entry_id: string;
	kind: string;
	filename: string | null;
	meta: string | null;
	created_at: number;
}

function rowToAttachment(row: AttachmentRow): Attachment {
	return {
		id: row.id,
		entryId: row.entry_id,
		kind: row.kind as AttachmentKind,
		filename: row.filename ?? undefined,
		meta: row.meta ? JSON.parse(row.meta) : undefined,
		createdAt: row.created_at
	};
}

const stmts = {
	insert: db.prepare(`
		INSERT INTO attachments (id, entry_id, kind, filename, meta, created_at)
		VALUES (@id, @entry_id, @kind, @filename, @meta, @created_at)
	`),
	getById: db.prepare('SELECT * FROM attachments WHERE id = ?'),
	getForEntry: db.prepare('SELECT * FROM attachments WHERE entry_id = ? ORDER BY created_at ASC'),
	delete: db.prepare('DELETE FROM attachments WHERE id = ?')
};

export function addAttachment(a: Attachment): Attachment {
	stmts.insert.run({
		id: a.id,
		entry_id: a.entryId,
		kind: a.kind,
		filename: a.filename ?? null,
		meta: a.meta ? JSON.stringify(a.meta) : null,
		created_at: a.createdAt
	});
	return a;
}

export function getAttachment(id: string): Attachment | undefined {
	const row = stmts.getById.get(id) as AttachmentRow | undefined;
	return row ? rowToAttachment(row) : undefined;
}

export function getAttachmentsForEntry(entryId: string): Attachment[] {
	return (stmts.getForEntry.all(entryId) as AttachmentRow[]).map(rowToAttachment);
}

/** Batch fetch for many entries in one query; entries without attachments are absent from the Map. */
export function getAttachmentsForEntries(entryIds: string[]): Map<string, Attachment[]> {
	const map = new Map<string, Attachment[]>();
	if (entryIds.length === 0) return map;
	const placeholders = entryIds.map(() => '?').join(', ');
	const rows = db
		.prepare(
			`SELECT * FROM attachments WHERE entry_id IN (${placeholders}) ORDER BY created_at ASC`
		)
		.all(...entryIds) as AttachmentRow[];
	for (const row of rows) {
		const attachment = rowToAttachment(row);
		const list = map.get(attachment.entryId);
		if (list) {
			list.push(attachment);
		} else {
			map.set(attachment.entryId, [attachment]);
		}
	}
	return map;
}

export function deleteAttachment(id: string): boolean {
	const result = stmts.delete.run(id);
	return result.changes > 0;
}
