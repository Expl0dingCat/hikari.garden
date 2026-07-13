import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types.js';
import { createCollection, getCollections } from '$lib/server/collections.js';
import { collectionCreateSchema, readJson } from '$lib/server/validate.js';

export const GET: RequestHandler = async () => {
	return json({ collections: getCollections() });
};

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.isAdmin) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}
	const result = await readJson(request, collectionCreateSchema);
	if (!result.ok) return result.response;
	const collection = createCollection(result.data.name, result.data.description);
	return json(collection, { status: 201 });
};
