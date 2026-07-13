/// <reference types="@sveltejs/kit" />
/// <reference no-default-lib="true" />
/// <reference lib="esnext" />
/// <reference lib="webworker" />

import { build, files, version } from '$service-worker';

const sw = self as unknown as ServiceWorkerGlobalScope;

const CACHE = `hikari-${version}`;
const PRECACHE = [...build, ...files];
const PRECACHE_SET = new Set(PRECACHE.map((path) => new URL(path, sw.location.origin).href));

sw.addEventListener('install', (event) => {
	event.waitUntil(
		(async () => {
			const cache = await caches.open(CACHE);
			await cache.addAll(PRECACHE);
			await sw.skipWaiting();
		})()
	);
});

sw.addEventListener('activate', (event) => {
	event.waitUntil(
		(async () => {
			for (const key of await caches.keys()) {
				if (key !== CACHE) await caches.delete(key);
			}
			await sw.clients.claim();
		})()
	);
});

sw.addEventListener('fetch', (event) => {
	const { request } = event;

	// never touch anything but GET
	if (request.method !== 'GET') return;

	const url = new URL(request.url);

	// other origins: let the browser handle it
	if (url.origin !== sw.location.origin) return;

	// api routes are network only — never cached, never intercepted
	if (url.pathname.startsWith('/api/')) return;

	// cache-first for immutable build assets + static files
	if (PRECACHE_SET.has(url.href)) {
		event.respondWith(
			(async () => {
				const cache = await caches.open(CACHE);
				const cached = await cache.match(request);
				return cached ?? fetch(request);
			})()
		);
		return;
	}

	// Owner-only sections whose SSR HTML embeds private data (opened letter
	// bodies, admin affordances). Never written to Cache Storage — the cache
	// outlives logout, so on a shared device a later visitor could otherwise
	// be served the owner's authenticated pages from the offline fallback.
	const isPrivate =
		url.pathname === '/mailbox' ||
		url.pathname.startsWith('/mailbox/') ||
		url.pathname === '/greenhouse' ||
		url.pathname.startsWith('/greenhouse/');

	// network-first for navigations, so sections keep working offline once visited
	if (request.mode === 'navigate') {
		event.respondWith(
			(async () => {
				const cache = await caches.open(CACHE);
				try {
					const response = await fetch(request);
					const cacheControl = response.headers.get('Cache-Control') ?? '';
					const cacheable =
						response.ok && !isPrivate && !/no-store|private/i.test(cacheControl);
					if (cacheable) cache.put(request, response.clone());
					return response;
				} catch {
					if (!isPrivate) {
						const cached = await cache.match(request);
						if (cached) return cached;
						// last resort: the garden itself
						const root = await cache.match('/');
						if (root) return root;
					}
					return new Response('offline — come back when the light returns', {
						status: 503,
						headers: { 'Content-Type': 'text/plain; charset=utf-8' }
					});
				}
			})()
		);
	}
});
