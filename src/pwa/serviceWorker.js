/**
 * The service worker (step 29): a small program the browser keeps running
 * apart from the page. It answers the app's requests from copies kept on
 * the phone, so the sky works without internet, and it is what lets the
 * app be installed.
 *
 * Not loaded as it is: src/pwa/buildServiceWorker.js writes sw.js when the
 * app is built, with BASE, VERSION and PRECACHE first, then the rules of
 * strategy.js, then this code. So here those names already exist.
 * Written by hand, without libraries (decided in step 29).
 */
/* global BASE, VERSION, PRECACHE, SHELL_CACHE_PREFIX, IMAGE_CACHE, strategyFor */

const SHELL_CACHE = SHELL_CACHE_PREFIX + VERSION;

// Each file of the app has one content per address, so the copy is found by
// its address alone: the server's "Vary" header (for example "Vary: Origin",
// and code files are asked for with an Origin header) must not hide it
const FIND = { ignoreSearch: true, ignoreVary: true };

// Installing: keep a copy of every file of the app ("cache: reload" skips the
// browser's own short-term copies, so these are the ones just published)
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(PRECACHE.map((file) => new Request(BASE + file, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

// Activating: the new version takes over and the older copies are deleted
// (the photos stay: their names never change)
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names.filter((name) => name.startsWith(SHELL_CACHE_PREFIX) && name !== SHELL_CACHE).map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const strategy = request.mode === "navigate" ? "page" : strategyFor(url.pathname, BASE);
  if (strategy === "none") return;
  event.respondWith(answer(strategy, request));
});

async function answer(strategy, request) {
  if (strategy === "page") {
    // Opening the app: the newest page if there is internet, the kept one if
    // not. "no-cache" skips the browser's own short-term copy, which could be
    // an older page pointing to code files that are no longer kept
    try {
      return await fetch(request, { cache: "no-cache" });
    } catch {
      return (await caches.match(BASE + "index.html", FIND)) ?? Response.error();
    }
  }
  if (strategy === "network-first") {
    try {
      const response = await fetch(request);
      if (response.ok) (await caches.open(SHELL_CACHE)).put(request, response.clone());
      return response;
    } catch {
      return (await caches.match(request, FIND)) ?? Response.error();
    }
  }
  if (strategy === "image") {
    const cache = await caches.open(IMAGE_CACHE);
    const kept = await cache.match(request, FIND);
    if (kept) return kept;
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  }
  // cache-first
  return (await caches.match(request, FIND)) ?? fetch(request);
}
