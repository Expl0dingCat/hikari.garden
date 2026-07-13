import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types.js';
import { deleteLetter, openLetter } from '$lib/server/letters.js';
import { letterActionSchema, readJson } from '$lib/server/validate.js';
import { todayInOwnerTimezone } from '$lib/server/today.js';

export const POST: RequestHandler = async ({ params, request, locals }) => {
	if (!locals.isAdmin) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}
	const result = await readJson(request, letterActionSchema);
	if (!result.ok) return result.response;

	const opened = openLetter(params.id, todayInOwnerTimezone());
	if (opened === null) {
		return json({ error: 'Not found' }, { status: 404 });
	}
	if (opened === 'sealed') {
		return json({ error: 'This letter is still sealed' }, { status: 403 });
	}
	return json(opened);
};

export const DELETE: RequestHandler = async ({ params, locals }) => {
	if (!locals.isAdmin) {
		return json({ error: 'Unauthorized' }, { status: 401 });
	}
	if (!deleteLetter(params.id)) {
		return json({ error: 'Not found' }, { status: 404 });
	}
	return json({ ok: true });
};
