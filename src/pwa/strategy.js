/**
 * Offline rules (step 29): which files the app keeps on the phone, and how
 * each request is answered. Used in two places: by the service worker
 * (src/pwa/serviceWorker.js, which gets this file pasted in when the app is
 * built) and by the build plugin (src/pwa/buildServiceWorker.js), which
 * lists the files to keep. Plain functions, so they can be tested.
 *
 * What is kept (chosen in step 29): everything except the card photos,
 * about 1.5 MB. A photo is kept once its card has been opened.
 */

/** Name of the cache with the app itself; the version changes with every publication. */
const SHELL_CACHE_PREFIX = "astereon-shell-";

/** Photos seen in the cards, kept across versions (they never change name). */
const IMAGE_CACHE = "astereon-images-v1";

/**
 * Data refreshed every 6 hours by GitHub Actions, without a new version of
 * the app: the satellites' orbits (step 27) and the news (step 33).
 */
const CHANGING_FILES = ["data/satellites.json", "data/news.json"];

/**
 * Whether a built file is kept on the phone when the app is installed.
 * Left out: the card photos (kept when first seen), the picture used when
 * the link is shared, and the service worker itself.
 *
 * @param {string} file path inside the built site, like "data/stars.json"
 */
function isPrecached(file) {
  if (file.startsWith("images/")) return false;
  if (file === "og-image.jpg" || file === "sw.js") return false;
  if (file.endsWith(".map") || file.endsWith(".DS_Store")) return false;
  return true;
}

/**
 * How to answer a request for a file of the app.
 * - "network-first": the page, the satellites' orbits and the news (both
 *   refreshed every 6 hours): from the internet when there is one, the kept
 *   copy otherwise.
 * - "cache-first": everything else of the app (code, styles, fonts, star
 *   and landscape data): it only changes with a new version, which keeps
 *   new copies.
 * - "image": card photos: kept the first time they are seen.
 * - "none": not ours (another site): the browser handles it as usual.
 *
 * @param {string} pathname of the request, like "/astereon/data/stars.json"
 * @param {string} base where the app lives, like "/astereon/"
 * @returns {"network-first" | "cache-first" | "image" | "none"}
 */
function strategyFor(pathname, base) {
  if (!pathname.startsWith(base)) return "none";
  const file = pathname.slice(base.length);
  if (CHANGING_FILES.includes(file) || file === "" || file === "index.html") return "network-first";
  if (file.startsWith("images/")) return "image";
  if (file === "sw.js") return "none";
  return "cache-first";
}

/**
 * Whether an answer from the internet can be kept and used. On 13/12/2026
 * GitHub Pages published some files empty (0 bytes, with status 200: the
 * page and stars.json among them), and the phone kept those empty copies:
 * the app showed nothing, then no stars. An empty file of the app is never
 * right, so it is treated like no answer.
 *
 * @param {{ok: boolean}} response
 * @param {number} byteLength size of its body
 */
function isUsable(response, byteLength) {
  return response.ok && byteLength > 0;
}

export { CHANGING_FILES, IMAGE_CACHE, SHELL_CACHE_PREFIX, isPrecached, isUsable, strategyFor };
