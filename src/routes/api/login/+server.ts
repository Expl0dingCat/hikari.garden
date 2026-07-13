import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types.js';
import { verifyLogin, createSession } from '$lib/server/auth.js';
import { loginSchema, readJson } from '$lib/server/validate.js';
import { rateLimit } from '$lib/server/ratelimit.js';

export const POST: RequestHandler = async ({ request, cookies, getClientAddress }) => {
	if (!rateLimit(`login:${getClientAddress()}`, 5, 15 * 60_000)) {
		return json({ error: 'Too many attempts — try again in a few minutes' }, { status: 429 });
	}

	const result = await readJson(request, loginSchema);
	if (!result.ok) return result.response;
	const { password } = result.data;

	const role = password ? verifyLogin(password) : null;
	if (!role) {
		return json({ error: 'Invalid password' }, { status: 401 });
	}

	const token = createSession(role);
	cookies.set('session', token, {
		path: '/',
		httpOnly: true,
		sameSite: 'strict',
		secure: true,
		maxAge: 7 * 24 * 60 * 60
	});

	return json({ ok: true, role });
};
