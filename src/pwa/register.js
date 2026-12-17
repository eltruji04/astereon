/**
 * Registers the service worker (dist/sw.js, written when the app is built)
 * that keeps the app on the phone for offline use. Only in the published
 * app: while developing, files change all the time and must not be kept.
 */
export function registerServiceWorker() {
  if (!("serviceWorker" in navigator) || !import.meta.env.PROD) return;
  const register = () =>
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {
      // Not available (for example, private browsing): the app works online as before
    });
  // The app calls this after the stars have loaded: with a slow connection
  // the page has usually finished loading by then, and its "load" event will
  // not come again. Waiting for it only if it has not happened yet keeps the
  // worker's downloads from slowing down the first sky.
  if (document.readyState === "complete") register();
  else window.addEventListener("load", register);
}
