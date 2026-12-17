/**
 * The service worker written when the app is built: it lists the
 * files to keep, and its version changes when any of them changes.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { listFiles, serviceWorkerCode } from "../../src/pwa/buildServiceWorker.js";

/** A pretend built site in a temporary folder. */
function fakeSite(files) {
  const dir = mkdtempSync(join(tmpdir(), "astereon-sw-"));
  for (const [file, text] of Object.entries(files)) {
    const path = join(dir, file);
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, text);
  }
  return dir;
}

const SITE = {
  "index.html": "<html></html>",
  "assets/index-abc.js": "console.log(1)",
  "data/stars.json": "{}",
  "data/satellites.json": '{"a": 1}',
  "data/news.json": '{"items": []}',
  "images/jupiter.jpg": "jpg",
  "og-image.jpg": "jpg",
};

describe("serviceWorkerCode", () => {
  it("lists every file of the site, sorted", () => {
    expect(listFiles(fakeSite(SITE))).toEqual(Object.keys(SITE).sort());
  });

  it("keeps everything but the photos", () => {
    const { precache } = serviceWorkerCode(fakeSite(SITE), "/astereon/");
    expect(precache).toEqual([
      "assets/index-abc.js",
      "data/news.json",
      "data/satellites.json",
      "data/stars.json",
      "index.html",
    ]);
  });

  it("makes a worker that runs, with its values and rules", () => {
    const { code, version } = serviceWorkerCode(fakeSite(SITE), "/astereon/");
    expect(code).toMatch(/^\/\/ Made by src\/pwa\/buildServiceWorker\.js/);
    expect(code).not.toMatch(/^export /m);
    // Run it with a pretend "self", to check it is valid code and its rules work
    const listeners = {};
    const self = { addEventListener: (type, listener) => (listeners[type] = listener) };
    const strategyFor = new Function("self", `${code}\nreturn { BASE, VERSION, PRECACHE, strategyFor };`)(self);
    expect(strategyFor.VERSION).toBe(version);
    expect(strategyFor.PRECACHE).toContain("index.html");
    expect(strategyFor.strategyFor("/astereon/data/stars.json", strategyFor.BASE)).toBe("cache-first");
    expect(Object.keys(listeners).sort()).toEqual(["activate", "fetch", "install"]);
  });

  it("changes its version when a kept file changes, but not with new satellite orbits or news", () => {
    const { version } = serviceWorkerCode(fakeSite(SITE), "/astereon/");
    const newStars = serviceWorkerCode(fakeSite({ ...SITE, "data/stars.json": '{"new": true}' }), "/astereon/");
    const newOrbits = serviceWorkerCode(fakeSite({ ...SITE, "data/satellites.json": '{"a": 2}' }), "/astereon/");
    expect(newStars.version).not.toBe(version);
    expect(newOrbits.version).toBe(version);
    const newNews = serviceWorkerCode(fakeSite({ ...SITE, "data/news.json": '{"items": [1]}' }), "/astereon/");
    expect(newNews.version).toBe(version);
  });
});
