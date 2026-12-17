/**
 * News (step 33): what the app keeps from public/data/news.json, and that
 * the copy in the repository (written by scripts/data/fetch_news.py) is sound.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import texts from "../../src/i18n/es.js";
import { MAX_NEWS, newsItems } from "../../src/services/news.js";

const META = {
  sources: [
    { id: "eso", name: "ESO" },
    { id: "nasa", name: "NASA Ciencia" },
  ],
};
const item = (overrides) => ({
  source: "eso",
  title: "Una galaxia",
  summary: "Resumen.",
  url: "https://www.eso.org/public/spain/news/eso2615/",
  date: "2026-12-10T08:00:00Z",
  image: "https://cdn.eso.org/images/thumb300y/eso2615a.jpg",
  ...overrides,
});

describe("newsItems", () => {
  it("puts the newest first, with the source's name and a real date", () => {
    const news = newsItems({
      meta: META,
      items: [item({ title: "Vieja", date: "2026-11-01T00:00:00Z" }), item({ title: "Nueva", source: "nasa" })],
    });
    expect(news.map((n) => n.title)).toEqual(["Nueva", "Vieja"]);
    expect(news[0].source).toBe("NASA Ciencia");
    expect(news[0].date).toEqual(new Date("2026-12-10T08:00:00Z"));
  });

  it("leaves out news without a safe link, a known source or a date", () => {
    const news = newsItems({
      meta: META,
      items: [
        item({ url: "http://example.org/" }),
        item({ url: "javascript:alert(1)" }),
        item({ source: "other" }),
        item({ date: "never" }),
        item({ title: "" }),
        item({ title: "Bien" }),
      ],
    });
    expect(news.map((n) => n.title)).toEqual(["Bien"]);
  });

  it("drops a picture that is not https, but keeps the news", () => {
    const [news] = newsItems({ meta: META, items: [item({ image: "http://cdn.eso.org/a.jpg" })] });
    expect(news.image).toBeNull();
  });

  it(`shows at most ${MAX_NEWS}`, () => {
    const items = Array.from({ length: 30 }, (_, i) => item({ title: `N${i}` }));
    expect(newsItems({ meta: META, items })).toHaveLength(MAX_NEWS);
  });

  it("copes with a missing or broken file", () => {
    expect(newsItems(null)).toEqual([]);
    expect(newsItems({})).toEqual([]);
  });
});

describe("formatDate", () => {
  it('writes "10 dic", and the year only when asked', () => {
    const date = new Date("2026-12-10T15:00:00Z");
    expect(texts.formatDate(date, "America/Montevideo")).toBe("10 dic");
    expect(texts.formatDate(new Date("2025-07-06T15:00:00Z"), "America/Montevideo", true)).toBe("6 jul 2025");
  });

  it("uses Montevideo's day, not the computer's", () => {
    // 01:00 UTC on the 11th is still the 10th in Montevideo (UTC-3)
    expect(texts.formatDate(new Date("2026-12-11T01:00:00Z"), "America/Montevideo")).toBe("10 dic");
  });
});

describe("public/data/news.json", () => {
  const data = JSON.parse(readFileSync(new URL("../../public/data/news.json", import.meta.url), "utf-8"));

  it("comes from the three sources Santiago chose, with their licenses", () => {
    expect(data.meta.sources.map((s) => s.id)).toEqual(["nasa", "eso", "noirlab"]);
    for (const source of data.meta.sources) {
      expect(source.feed).toMatch(/^https:\/\//);
      expect(source.license).toBeTruthy();
    }
  });

  it("has complete news that the app keeps", () => {
    expect(data.items.length).toBeGreaterThan(5);
    expect(newsItems(data)).toHaveLength(Math.min(data.items.length, MAX_NEWS));
    for (const news of data.items) {
      expect(news.title).not.toMatch(/<|Release:/);
      expect(news.summary.length).toBeLessThanOrEqual(281);
    }
  });
});
