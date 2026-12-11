/**
 * Vite plugin (step 29): after the app is built, writes dist/sw.js, the
 * service worker, with the list of files to keep on the phone.
 *
 * Runs in Node while building (not in the browser). The worker is put
 * together from three pieces: the values (BASE, VERSION, PRECACHE), the
 * rules of strategy.js, and serviceWorker.js.
 *
 * VERSION is a fingerprint of every kept file: if any of them changes, so
 * does sw.js, and the phone downloads the new version. The satellites'
 * orbits and the news are left out of it: they change every 6 hours, and
 * the worker always asks the internet for them first anyway.
 */

import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { CHANGING_FILES, isPrecached } from "./strategy.js";

const here = (file) => new URL(file, import.meta.url);

/** Every file inside a folder, as paths with "/" (like "data/stars.json"), sorted. */
export function listFiles(dir) {
  const files = [];
  const walk = (folder) => {
    for (const name of readdirSync(folder)) {
      const path = join(folder, name);
      if (statSync(path).isDirectory()) walk(path);
      else files.push(relative(dir, path).split(sep).join("/"));
    }
  };
  walk(dir);
  return files.sort();
}

/**
 * The text of sw.js for a built site.
 *
 * @param {string} outDir the built site (dist)
 * @param {string} base where the app is served, like "/astereon/"
 * @returns {{code: string, precache: string[], version: string}}
 */
export function serviceWorkerCode(outDir, base) {
  const precache = listFiles(outDir).filter(isPrecached);
  const rules = readFileSync(here("./strategy.js"), "utf-8").replace(/^export \{[^}]*\};?\s*$/m, "");
  const worker = readFileSync(here("./serviceWorker.js"), "utf-8");
  const hash = createHash("sha256").update(rules).update(worker);
  for (const file of precache) {
    if (CHANGING_FILES.includes(file)) continue;
    hash.update(file).update(readFileSync(join(outDir, file)));
  }
  const version = hash.digest("hex").slice(0, 12);
  const values =
    "// Made by src/pwa/buildServiceWorker.js when the app is built: do not edit\n" +
    `const BASE = ${JSON.stringify(base)};\n` +
    `const VERSION = ${JSON.stringify(version)};\n` +
    `const PRECACHE = ${JSON.stringify(precache, null, 1)};\n`;
  return { code: `${values}\n${rules}\n${worker}`, precache, version };
}

/** The plugin, for vite.config.js. */
export function buildServiceWorker() {
  let config;
  return {
    name: "astereon-service-worker",
    apply: "build",
    configResolved(resolved) {
      config = resolved;
    },
    closeBundle() {
      const outDir = join(config.root, config.build.outDir);
      const { code, precache, version } = serviceWorkerCode(outDir, config.base);
      writeFileSync(join(outDir, "sw.js"), code);
      config.logger.info(`sw.js: ${precache.length} files kept for offline use (version ${version})`);
    },
  };
}
