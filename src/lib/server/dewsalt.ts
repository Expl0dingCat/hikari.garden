import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { resolve } from 'path';

const SALT_FILE = resolve('data', '.dew-salt');

let cached: string | null = null;

/**
 * Salt for hashing visitor IPs on dew gifts. Uses HIKARI_DEW_SALT when set;
 * otherwise a random per-install salt persisted beside the database — never a
 * constant committed to source, since sha256(ip + known-salt) is reversible by
 * enumerating the IPv4 space.
 */
export function getDewSalt(): string {
	if (process.env.HIKARI_DEW_SALT) return process.env.HIKARI_DEW_SALT;
	if (cached) return cached;
	try {
		if (existsSync(SALT_FILE)) {
			const salt = readFileSync(SALT_FILE, 'utf8').trim();
			if (salt) {
				cached = salt;
				return salt;
			}
		}
		mkdirSync(resolve('data'), { recursive: true });
		const salt = randomBytes(32).toString('hex');
		writeFileSync(SALT_FILE, salt, { mode: 0o600 });
		cached = salt;
		return salt;
	} catch {
		// Filesystem unavailable — fall back to a per-process random salt.
		// Dedup weakens across restarts, but visitor anonymity is preserved.
		cached = randomBytes(32).toString('hex');
		return cached;
	}
}
