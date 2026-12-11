/**
 * Installing the app (step 29). Chrome (on Android and on computers) tells
 * the page when the app can be installed, with the "beforeinstallprompt"
 * event; the page keeps it and shows its own button ("Instalar Astereon",
 * in the layers panel) instead of the browser's banner. Safari on the
 * iPhone has no such event: there it is installed from Share → Add to
 * Home Screen, and the button never shows.
 */

/**
 * @param {Window} [win] the browser window (a fake one in the tests)
 * @returns {{readonly available: boolean, install: () => Promise<boolean>, onChange: (listener: () => void) => void}}
 */
export function createInstaller(win = globalThis.window) {
  let pending = null; // the browser's install offer, while there is one
  const listeners = [];
  const changed = () => listeners.forEach((listener) => listener());

  win.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault(); // no browser banner: the app shows its own button
    pending = event;
    changed();
  });
  win.addEventListener("appinstalled", () => {
    pending = null;
    changed();
  });

  return {
    get available() {
      return pending !== null;
    },
    /** Shows the browser's install question; true if the person said yes. */
    async install() {
      if (!pending) return false;
      const offer = pending;
      pending = null; // an offer can be used only once
      offer.prompt();
      const { outcome } = await offer.userChoice;
      changed();
      return outcome === "accepted";
    },
    onChange(listener) {
      listeners.push(listener);
    },
  };
}
