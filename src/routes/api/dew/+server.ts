import { createHash } from 'node:crypto';
import { json } from '@sveltejs/kit';
import { z } from 'zod';
import type { RequestHandler } from './$types.js';
import { giftDew, getDewCount } from '$lib/server/dew.js';
import { getEntryById } from '$lib/server/entries.js';
import { rateLimit } from '$lib/server/ratelimit.js';
import { readJson } from '$lib/server/validate.js';
import { getDewSalt } from '$lib/server/dewsalt.js';

const dewGiftSchema = z.object({
	entryId: z.string().uuid()
});

// Public on purpose — visitors gifting dew is the point of the garden.
export const POST: RequestHandler = async ({ request, getClientAddress }) => {
	const address = getClientAddress();
	if (!rateLimit('dew:' + address, 12, 60_000)) {
		return json({ error: 'too many dewdrops, rest a moment' }, { status: 429 });
	}

	const result = await readJson(request, dewGiftSchema);
	if (!result.ok) return result.response;
	const { entryId } = result.data;

	if (!getEntryById(entryId)) {
		return json({ error: 'Not found' }, { status: 404 });
	}

	const ipHash = createHash('sha256')
		.update(address + getDewSalt())
		.digest('hex');

	return json(giftDew(entryId, ipHash));
};

export const GET: RequestHandler = async ({ url }) => {
	const entryId = url.searchParams.get('entryId');
	const parsed = dewGiftSchema.safeParse({ entryId });
	if (!parsed.success) {
		return json({ error: 'Invalid entryId' }, { status: 400 });
	}
	return json({ count: getDewCount(parsed.data.entryId) });
};
