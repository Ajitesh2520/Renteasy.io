/*
 * RentEasy service worker.
 *
 * Deliberately small:
 * - Pages are always fetched fresh from the network, so owners never see stale rent
 *   status, and no tenant data is stored on the phone. If the network is down,
 *   the /offline page is shown instead.
 * - Static build files (/_next/static) and icons are cached, so the app opens fast.
 * - Requests to other origins (Supabase, WhatsApp) are never touched.
 *
 * Bump VERSION when you change this file to clear old caches.
 */
const VERSION = "v2";
const STATIC_CACHE = `renteasy-static-${VERSION}`;
const SHELL_CACHE = `renteasy-shell-${VERSION}`;
const OFFLINE_URL = "/offline";
const SHELL_FILES = [OFFLINE_URL, "/icons/icon-192.png", "/icons/icon-512.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  const keep = [STATIC_CACHE, SHELL_CACHE];
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith("renteasy-") && !keep.includes(key))
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Page loads: network only, offline page as fallback.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).catch(async () => {
        const cached = await caches.match(OFFLINE_URL);
        return cached || new Response("You are offline.", { status: 503 });
      }),
    );
    return;
  }

  // Build files have content hashes in their names, so cache-first is safe.
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const hit = await cache.match(request);
        if (hit) return hit;
        const response = await fetch(request);
        if (response.ok) cache.put(request, response.clone());
        return response;
      }),
    );
  }
});
