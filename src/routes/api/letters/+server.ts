import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types.js';
import { createLetter, getLetters } from '$lib/server/letters.js';
import { letterCreateSchema, readJson } from '$lib/server/validate.js';

// Letters are private to the gardener — every route is owner-only
export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.isAdmin) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}
	return json({ letters: getLetters() });
};

export const POST: RequestHandler = async ({ request, locals }) => {
	if (!locals.isAdmin) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}
	const result = await readJson(request, letterCreateSchema);
	if (!result.ok) return result.response;
	const { body, unlockDate, entryId } = result.data;
	const letter = createLetter(body, unlockDate, entryId);
	// Never echo the body back into list-shaped responses; creation returns it once
	return json(letter, { status: 201 });
};
