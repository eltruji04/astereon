import { describe, expect, it } from "vitest";
import { createInstaller } from "../../../src/ui/layers/install.js";

/** A pretend window that can send events. */
function fakeWindow() {
  const listeners = {};
  return {
    addEventListener: (type, listener) => (listeners[type] = listener),
    send: (type, event = {}) => listeners[type](event),
  };
}

/** A pretend "beforeinstallprompt" event; the person answers `outcome`. */
function installOffer(outcome) {
  const offer = {
    prevented: false,
    prompted: false,
    preventDefault() {
      offer.prevented = true;
    },
    prompt() {
      offer.prompted = true;
    },
    userChoice: Promise.resolve({ outcome }),
  };
  return offer;
}

describe("createInstaller (step 29)", () => {
  it("has nothing to offer until the browser says the app can be installed", () => {
    const win = fakeWindow();
    const installer = createInstaller(win);
    expect(installer.available).toBe(false);
    const offer = installOffer("accepted");
    win.send("beforeinstallprompt", offer);
    expect(offer.prevented).toBe(true); // no browser banner
    expect(installer.available).toBe(true);
  });

  it("shows the browser's question once, and tells if it was accepted", async () => {
    const win = fakeWindow();
    const installer = createInstaller(win);
    const changes = [];
    installer.onChange(() => changes.push(installer.available));
    const offer = installOffer("accepted");
    win.send("beforeinstallprompt", offer);
    expect(await installer.install()).toBe(true);
    expect(offer.prompted).toBe(true);
    expect(installer.available).toBe(false);
    expect(await installer.install()).toBe(false); // used up
    expect(changes).toEqual([true, false]);
  });

  it("hides the button once the app is installed", () => {
    const win = fakeWindow();
    const installer = createInstaller(win);
    win.send("beforeinstallprompt", installOffer("dismissed"));
    win.send("appinstalled");
    expect(installer.available).toBe(false);
  });
});
