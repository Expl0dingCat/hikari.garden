import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types.js';
import {
	addEntryToCollection,
	deleteCollection,
	getCollection,
	removeEntryFromCollection,
	updateCollection
} from '$lib/server/collections.js';
import { getEntryById } from '$lib/server/entries.js';
import { collectionEntryActionSchema, collectionUpdateSchema, readJson } from '$lib/server/validate.js';

export const PATCH: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.isAdmin) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}
	const result = await readJson(request, collectionUpdateSchema);
	if (!result.ok) return result.response;
	const updated = updateCollection(params.id, result.data);
	if (!updated) {
		return json({ error: 'Not found' }, { status: 404 });
	}
	return json(updated);
};

export const POST: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.isAdmin) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}
	const result = await readJson(request, collectionEntryActionSchema);
	if (!result.ok) return result.response;
	const { action, entryId } = result.data;

	if (!getCollection(params.id)) {
		return json({ error: 'Not found' }, { status: 404 });
	}
	if (action === 'add') {
		if (!getEntryById(entryId)) {
			return json({ error: 'Entry not found' }, { status: 404 });
		}
		addEntryToCollection(params.id, entryId);
	} else {
		removeEntryFromCollection(params.id, entryId);
	}
	return json(getCollection(params.id));
};

export const DELETE: RequestHandler = async ({ params, locals }) => {
	if (!locals.isAdmin) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}
	if (!deleteCollection(params.id)) {
		return json({ error: 'Not found' }, { status: 404 });
	}
	return json({ ok: true });
};
