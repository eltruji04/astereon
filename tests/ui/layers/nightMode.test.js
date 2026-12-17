import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { NIGHT_RED, NIGHT_SKY_STYLE, SKY_STYLE } from "../../../src/render/theme.js";
import { NIGHT_STORAGE_KEY, applyNightMode, loadNightMode, saveNightMode } from "../../../src/ui/layers/nightMode.js";

function memoryStorage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
}

/** Every color string inside a style object, however deep. */
function colorsIn(value) {
  if (typeof value === "string") return /^(#|rgb)/.test(value) ? [value] : [];
  // [r, g, b] colors (the 3D landscape mixes them)
  if (Array.isArray(value) && value.length === 3 && value.every((v) => typeof v === "number")) {
    return [`rgb(${value.join(", ")})`];
  }
  if (value && typeof value === "object") return Object.values(value).flatMap(colorsIn);
  return [];
}

/** [r, g, b] of "#rrggbb", "rgb(r, g, b)" or "rgba(r, g, b, a)". */
function channels(color) {
  if (color.startsWith("#")) return [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16));
  return color
    .match(/[\d.]+/g)
    .slice(0, 3)
    .map(Number);
}

describe("night sky style", () => {
  it("uses only reds and black: green and blue are at most a third of red", () => {
    const colors = colorsIn(NIGHT_SKY_STYLE);
    expect(colors.length).toBeGreaterThan(10);
    for (const color of colors) {
      const [r, g, b] = channels(color);
      expect(g, color).toBeLessThanOrEqual(r / 3);
      expect(b, color).toBeLessThanOrEqual(r / 3);
    }
  });

  it("gives every star the same red (the normal style uses their real colors)", () => {
    expect(NIGHT_SKY_STYLE.star.color).toBe(`rgb(${NIGHT_RED.join(", ")})`);
    expect(SKY_STYLE.star.color).toBeUndefined();
  });

  it("keeps the same sizes and fonts as the normal style", () => {
    expect(NIGHT_SKY_STYLE.star.sizes).toBe(SKY_STYLE.star.sizes);
    expect(NIGHT_SKY_STYLE.cardinals.font).toBe(SKY_STYLE.cardinals.font);
  });
});

describe("loadNightMode and saveNightMode", () => {
  it("start with night mode off, and remember the choice", () => {
    const storage = memoryStorage();
    expect(loadNightMode(storage)).toBe(false);
    saveNightMode(true, storage);
    expect(storage.getItem(NIGHT_STORAGE_KEY)).toBe("on");
    expect(loadNightMode(storage)).toBe(true);
  });

  it("work when storage is blocked", () => {
    const blocked = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
    };
    expect(loadNightMode(blocked)).toBe(false);
    expect(() => saveNightMode(true, blocked)).not.toThrow();
  });
});

describe("applyNightMode", () => {
  it("marks the page and darkens the phone's browser bar", () => {
    const attributes = new Map();
    const meta = { content: "#0B0E1A", setAttribute: (_name, value) => (meta.content = value) };
    const doc = {
      documentElement: { toggleAttribute: (name, on) => (on ? attributes.set(name, "") : attributes.delete(name)) },
      querySelector: () => meta,
    };
    applyNightMode(true, doc);
    expect(attributes.has("data-night")).toBe(true);
    expect(meta.content).toBe("#000000");
    applyNightMode(false, doc);
    expect(attributes.has("data-night")).toBe(false);
    expect(meta.content).toBe("#0B0E1A");
  });
});

describe("index.html", () => {
  it("applies night mode before the first paint, with the same storage key", () => {
    const html = readFileSync(new URL("../../../index.html", import.meta.url), "utf-8");
    const head = html.slice(0, html.indexOf("</head>"));
    expect(head).toContain(`localStorage.getItem("${NIGHT_STORAGE_KEY}") === "on"`);
  });
});
