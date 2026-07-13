import type { PageServerLoad } from './$types.js';
import { getAllEntries } from '$lib/server/entries.js';
import { getAttachmentsForEntries } from '$lib/server/attachments.js';
import type { AttachmentKind } from '$lib/types.js';

export const load: PageServerLoad = async ({ locals }) => {
	// getAllEntries returns date ASC — the meadow reads newest first
	const entries = getAllEntries().reverse();

	const attachmentMap = getAttachmentsForEntries(entries.map((e) => e.id));
	const attachmentKinds: Record<string, AttachmentKind[]> = {};
	for (const [entryId, attachments] of attachmentMap) {
		attachmentKinds[entryId] = [...new Set(attachments.map((a) => a.kind))];
	}

	return {
		entries,
		attachmentKinds,
		isAdmin: locals.isAdmin
	};
};
