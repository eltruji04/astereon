/**
 * Step 21: every text the user sees lives in src/i18n, so the app can be
 * translated by adding one file. These checks catch a text written straight
 * into the code by mistake.
 */
import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import texts from "../../src/i18n/es.js";

const SRC = fileURLToPath(new URL("../../src/", import.meta.url));

/** All .js files under src/, except the texts themselves. */
function codeFiles(dir = SRC) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === "i18n" ? [] : codeFiles(path);
    return entry.name.endsWith(".js") ? [path] : [];
  });
}

/** The code without its comments (they are in English and may say anything). */
function withoutComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
}

const files = codeFiles().map((path) => [relative(SRC, path), withoutComments(readFileSync(path, "utf-8"))]);

describe("texts live in src/i18n", () => {
  it("finds the code files", () => {
    expect(files.length).toBeGreaterThan(20);
  });

  it.each(files)("%s has no Spanish letters (á, é, í, ó, ú, ñ, ¿, ¡)", (_file, code) => {
    expect(code).not.toMatch(/[áéíóúñÁÉÍÓÚÑ¿¡]/);
  });

  it.each(files)("%s does not pick a language by hand (.es / .en)", (_file, code) => {
    expect(code).not.toMatch(/\.(es|en)\b(?!\.js)/);
  });
});

describe("pick", () => {
  it("chooses this file's language from a data field", () => {
    expect(texts.lang).toBe("es");
    expect(texts.pick({ es: "Sirio", en: "Sirius" })).toBe("Sirio");
    expect(texts.pick(null)).toBeNull();
    expect(texts.pick({ en: "Sirius" })).toBeNull();
  });
});
