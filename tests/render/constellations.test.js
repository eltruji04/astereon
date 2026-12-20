import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import texts from "../../src/i18n/es.js";
import { FING } from "../../src/astro/location.js";
import { createSkyContext } from "../../src/astro/coordinates.js";
import { drawConstellationNames, showsName, trimSegment } from "../../src/render/constellations.js";
import { SKY_STYLE } from "../../src/render/theme.js";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf-8"));
const { constellations } = read("../../public/data/constellations.json");
const { stars } = read("../../public/data/stars.json");

/** Separation in degrees between a [raHours, decDeg] point and a star (haversine formula). */
function separation([raHours, decDeg], star) {
  const rad = Math.PI / 180;
  const dDec = (star.decDeg - decDeg) * rad;
  const dRa = (star.raHours - raHours) * 15 * rad;
  const h = Math.sin(dDec / 2) ** 2 + Math.cos(decDeg * rad) * Math.cos(star.decDeg * rad) * Math.sin(dRa / 2) ** 2;
  return (2 * Math.asin(Math.sqrt(h))) / rad;
}

describe("constellations.json", () => {
  it("has the 88 constellations, each with lines, a name and a center", () => {
    expect(constellations).toHaveLength(88);
    expect(new Set(constellations.map((c) => c.id)).size).toBe(88);
    for (const c of constellations) {
      expect(texts.constellations[c.id], c.id).toBeTruthy();
      expect(c.lines.length, c.id).toBeGreaterThan(0);
      expect(c.labels.length, c.id).toBeGreaterThan(0);
      expect([1, 2, 3]).toContain(c.rank);
    }
  });

  it("keeps every point inside the sky (0-24 h, -90° to 90°)", () => {
    for (const c of constellations) {
      for (const [raHours, decDeg] of [c.center, ...c.labels, ...c.lines.flat()]) {
        expect(raHours).toBeGreaterThanOrEqual(0);
        expect(raHours).toBeLessThan(24);
        expect(Math.abs(decDeg)).toBeLessThanOrEqual(90);
      }
    }
  });

  it("joins the four stars of the Southern Cross, at their catalog positions", () => {
    const cross = constellations.find((c) => c.id === "Cru");
    const corners = cross.lines.flat();
    for (const id of ["acrux", "mimosa", "gacrux", "imai"]) {
      const star = stars.find((s) => s.id === id);
      const closest = Math.min(...corners.map((point) => separation(point, star)));
      expect(closest, id).toBeLessThan(0.001);
    }
  });

  it("puts almost every line end on a catalog star (the rest are fainter than magnitude 5)", () => {
    const points = new Map(constellations.flatMap((c) => c.lines.flat()).map((p) => [p.join(), p]));
    const onStar = [...points.values()].filter((p) => stars.some((s) => separation(p, s) < 0.02));
    expect(onStar.length / points.size).toBeGreaterThan(0.95);
  });

  it("names the Southern Cross even without zoom, like the best known ones", () => {
    expect(constellations.find((c) => c.id === "Cru").rank).toBe(1);
  });
});

describe("constellation names", () => {
  it("are written without their article", () => {
    expect(texts.constellationName("Cru")).toBe("Cruz del Sur");
    expect(texts.constellationName("Car")).toBe("Quilla");
    expect(texts.constellationName("CVn")).toBe("Perros de Caza");
    expect(texts.constellationName("Ori")).toBe("Orión");
  });
});

describe("showsName", () => {
  const { minPxPerDeg } = SKY_STYLE.constellations.label;

  it("always names the best known constellations", () => {
    expect(showsName(1, 1, minPxPerDeg)).toBe(true);
  });

  it("names the others only when zoomed in", () => {
    expect(showsName(2, 3.5, minPxPerDeg)).toBe(false); // a phone with the starting view
    expect(showsName(2, minPxPerDeg[2], minPxPerDeg)).toBe(true);
    expect(showsName(3, minPxPerDeg[2], minPxPerDeg)).toBe(false);
    expect(showsName(3, minPxPerDeg[3], minPxPerDeg)).toBe(true);
  });
});

describe("trimSegment", () => {
  it("stops a line a few pixels before each star", () => {
    expect(trimSegment({ x: 0, y: 0 }, { x: 100, y: 0 }, 4)).toEqual([
      { x: 4, y: 0 },
      { x: 96, y: 0 },
    ]);
  });

  it("drops a line too short to leave room around its stars", () => {
    expect(trimSegment({ x: 0, y: 0 }, { x: 0, y: 9 }, 4)).toBeNull();
  });

  it("leaves the line as it is without a gap", () => {
    const a = { x: 1, y: 2 };
    const b = { x: 3, y: 4 };
    expect(trimSegment(a, b, 0)).toEqual([a, b]);
  });
});

describe("drawConstellationNames", () => {
  // A pretend canvas that writes down every name, each letter 6 px wide
  const fakeContext = () => {
    const written = [];
    return {
      written,
      save() {},
      restore() {},
      measureText: (text) => ({ width: text.length * 6 }),
      fillText: (text, x, y) => written.push({ text, x, y }),
      strokeText() {}, // the dark edge around the letters
    };
  };
  const size = { width: 400, height: 400 };
  // Every point lands in the middle of the screen, very zoomed in (all ranks named)
  const frame = { scale: 1000, toScreen: () => ({ x: 200, y: 200 }) };
  const sky = createSkyContext(new Date("2026-12-11T02:30:00Z"), FING);
  const cross = constellations.find((c) => c.id === "Cru");
  const style = SKY_STYLE.constellations;
  const draw = (ctx, options) =>
    drawConstellationNames(ctx, size, frame, [cross], sky, style, {
      name: texts.constellationName,
      isHidden: () => false,
      ...options,
    });

  it("writes the name on its point", () => {
    const ctx = fakeContext();
    draw(ctx);
    expect(ctx.written).toEqual([{ text: "CRUZ DEL SUR", x: 200, y: 200 }]);
  });

  it("moves the name below a star's name that is in the way", () => {
    const ctx = fakeContext();
    draw(ctx, { taken: [{ x: 190, y: 192, w: 60, h: 16 }] });
    expect(ctx.written).toEqual([{ text: "CRUZ DEL SUR", x: 200, y: 216 }]);
  });

  it("leaves the name out when there is no room, unless it was chosen in the search", () => {
    const everything = [{ x: 0, y: 0, w: 400, h: 400 }];
    const ctx = fakeContext();
    draw(ctx, { taken: everything });
    expect(ctx.written).toEqual([]);
    draw(ctx, { taken: everything, selectedId: "Cru" });
    expect(ctx.written.map((w) => w.text)).toEqual(["CRUZ DEL SUR"]);
  });

  it("does not write a name behind the landscape", () => {
    const ctx = fakeContext();
    draw(ctx, { isHidden: () => true, selectedId: "Cru" });
    expect(ctx.written).toEqual([]);
  });
});
