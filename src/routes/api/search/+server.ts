import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types.js';
import { searchEntries } from '$lib/server/entries.js';
import { rateLimit } from '$lib/server/ratelimit.js';

export const GET: RequestHandler = async ({ url, getClientAddress }) => {
	if (!rateLimit(`search:${getClientAddress()}`, 30, 60_000)) {
		return json({ error: 'Too many requests' }, { status: 429 });
	}

	const q = (url.searchParams.get('q') ?? '').trim();
	if (q.length < 2 || q.length > 100) {
		return json({ error: 'Query must be between 2 and 100 characters' }, { status: 400 });
	}

	const results = searchEntries(q);
	return json({ results });
};
