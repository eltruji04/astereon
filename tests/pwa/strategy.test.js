/**
 * Offline rules: what is kept on the phone and how each request
 * is answered (src/pwa/strategy.js).
 */
import { describe, expect, it } from "vitest";
import { isPrecached, strategyFor } from "../../src/pwa/strategy.js";

const BASE = "/astereon/";

describe("isPrecached", () => {
  it("keeps the app, its data and its icons", () => {
    for (const file of [
      "index.html",
      "assets/index-abc.js",
      "data/stars.json",
      "data/landscape-pocitos.json",
      "data/landscape-mirador.json",
      "icons/icon-192.png",
      "manifest.webmanifest",
    ]) {
      expect(isPrecached(file), file).toBe(true);
    }
  });

  it("leaves out the card photos, the sharing picture and the worker itself", () => {
    for (const file of ["images/jupiter.jpg", "og-image.jpg", "sw.js", "assets/index-abc.js.map"]) {
      expect(isPrecached(file), file).toBe(false);
    }
  });
});

describe("strategyFor", () => {
  it("asks the internet first for the page, the satellites' orbits and the news", () => {
    expect(strategyFor("/astereon/", BASE)).toBe("network-first");
    expect(strategyFor("/astereon/index.html", BASE)).toBe("network-first");
    expect(strategyFor("/astereon/data/satellites.json", BASE)).toBe("network-first");
    expect(strategyFor("/astereon/data/news.json", BASE)).toBe("network-first");
    expect(strategyFor("/astereon/data/news-en.json", BASE)).toBe("network-first");
  });

  it("answers the rest of the app from the phone", () => {
    expect(strategyFor("/astereon/data/stars.json", BASE)).toBe("cache-first");
    expect(strategyFor("/astereon/assets/index-abc.js", BASE)).toBe("cache-first");
  });

  it("keeps photos once seen, and leaves alone what is not the app", () => {
    expect(strategyFor("/astereon/images/saturn.jpg", BASE)).toBe("image");
    expect(strategyFor("/astereon/sw.js", BASE)).toBe("none");
    expect(strategyFor("/other-site/", BASE)).toBe("none");
  });
});

describe("isUsable (GitHub Pages once served empty files)", () => {
  it("keeps only answers that are not errors and not empty", async () => {
    const { isUsable } = await import("../../src/pwa/strategy.js");
    expect(isUsable({ ok: true }, 372446)).toBe(true);
    expect(isUsable({ ok: true }, 0)).toBe(false); // an empty stars.json or page
    expect(isUsable({ ok: false }, 120)).toBe(false); // a 404 page
  });
});
