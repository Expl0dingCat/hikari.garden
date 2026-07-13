import { env } from '$env/dynamic/public';

/** Debug logging, enabled via PUBLIC_DEBUG=true (or localStorage 'hikari-debug' in the browser). */
export const debugEnabled =
	env.PUBLIC_DEBUG === 'true' ||
	(typeof localStorage !== 'undefined' && localStorage.getItem('hikari-debug') === '1');

export function dlog(...args: unknown[]) {
	if (debugEnabled) console.log(...args);
}
