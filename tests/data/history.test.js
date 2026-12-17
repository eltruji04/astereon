// The history of each day: public/data/history.json, written by
// scripts/data/build_history.py, against the Wikidata values it read
// (tests/fixtures/wikidata-history.json).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf-8"));
const { items } = read("../../public/data/history.json");
const wikidata = read("../fixtures/wikidata-history.json");

describe("history.json", () => {
  it("has many facts, spread over most of the year", () => {
    expect(items.length).toBeGreaterThan(150);
    expect(new Set(items.map((item) => item.date.slice(5))).size).toBeGreaterThan(140);
  });

  it("is sorted by day of the year, then by year", () => {
    const keys = items.map((item) => `${item.date.slice(5)} ${item.date}`);
    expect(keys).toEqual([...keys].sort());
  });

  it.each(["es", "en"])("has a title, a text, a kind and an https link in every fact (%s)", (lang) => {
    for (const item of items) {
      expect(item.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(["launch", "landing", "discovery", "event"]).toContain(item.kind);
      expect(item.title[lang].length).toBeGreaterThan(2);
      expect(item.text[lang].length).toBeGreaterThan(20);
      expect(item.url[lang]).toMatch(/^https:\/\//);
    }
  });

  it("links English readers to English pages", () => {
    for (const item of items) expect(item.url.en, item.title.en).not.toMatch(/es\.wikipedia\.org/);
  });

  it("dates every fact from Wikidata as Wikidata has it, to the day", () => {
    const prop = { launch: "P619", landing: "P620", discovery: "P575" };
    for (const item of items.filter((i) => i.qid)) {
      const values = wikidata[item.qid][prop[item.kind]];
      const match = values.find((value) => value.date === item.date);
      expect(match, `${item.title.es}`).toBeDefined();
      expect(match.precision).toBe(11);
      expect(match.gregorian).toBe(true);
    }
  });

  it("has nothing in the future", () => {
    const today = new Date().toISOString().slice(0, 10);
    expect(items.every((item) => item.date <= today)).toBe(true);
  });
});
