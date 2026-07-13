import type { Handle } from '@sveltejs/kit';
import { getSessionRole } from '$lib/server/auth.js';

export const handle: Handle = async ({ event, resolve }) => {
	const sessionToken = event.cookies.get('session');
	const role = sessionToken ? getSessionRole(sessionToken) : null;
	event.locals.role = role;
	// companion is not admin — mailbox, collections, letters stay owner-only
	event.locals.isAdmin = role === 'owner';
	return resolve(event);
};
