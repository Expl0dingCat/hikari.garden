import { hashSync, compareSync } from 'bcryptjs';
import { randomBytes } from 'crypto';
import { env } from '$env/dynamic/private';
import db from './db.js';

export type SessionRole = 'owner' | 'companion';

function getPasswordHash(): string {
	return env.HIKARI_ADMIN_PASSWORD_HASH ?? '';
}

export function verifyPassword(password: string): boolean {
	const hash = getPasswordHash();
	if (!hash) return false;
	return compareSync(password, hash);
}

export function verifyLogin(password: string): SessionRole | null {
	const ownerHash = getPasswordHash();
	if (ownerHash && compareSync(password, ownerHash)) return 'owner';

	// a second key, for someone dear — only when it's been set
	const companionHash = env.HIKARI_COMPANION_PASSWORD_HASH ?? '';
	if (companionHash && compareSync(password, companionHash)) return 'companion';

	return null;
}

export function hashPassword(password: string): string {
	return hashSync(password, 12);
}

export function createSession(role: SessionRole = 'owner'): string {
	const token = randomBytes(32).toString('hex');
	const now = Date.now();
	const expires = now + 7 * 24 * 60 * 60 * 1000; // 7 days

	db.prepare('INSERT INTO sessions (token, created_at, expires_at, role) VALUES (?, ?, ?, ?)').run(
		token,
		now,
		expires,
		role
	);

	// Clean up expired sessions
	db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(now);

	return token;
}

export function getSessionRole(token: string): SessionRole | null {
	const row = db
		.prepare('SELECT expires_at, role FROM sessions WHERE token = ?')
		.get(token) as { expires_at: number; role: SessionRole } | undefined;

	if (!row) return null;
	if (row.expires_at < Date.now()) {
		db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
		return null;
	}
	return row.role;
}

// Boolean-compatible wrapper for existing callers
export function validateSession(token: string): boolean {
	return getSessionRole(token) !== null;
}

export function destroySession(token: string): void {
	db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
}
