import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import {
  NATURAL_SKY_MAG,
  airMass,
  artificialRatioAt,
  bortleClass,
  citySky,
  lightMapFromPixels,
  limitAt,
  nakedEyeLimit,
  zenithSkyMag,
} from "../../src/astro/lightPollution.js";

const atlas = JSON.parse(readFileSync(new URL("../fixtures/light-atlas-points.json", import.meta.url), "utf8"));

/** Decodes the 8-bit grayscale PNG that scripts/data/build_lightpollution.py writes (rows filtered with Sub or Up). */
function readGrayPng(path) {
  const file = readFileSync(path);
  let offset = 8;
  let width = 0;
  let height = 0;
  const idat = [];
  while (offset < file.length) {
    const length = file.readUInt32BE(offset);
    const kind = file.toString("latin1", offset + 4, offset + 8);
    const body = file.subarray(offset + 8, offset + 8 + length);
    if (kind === "IHDR") {
      width = body.readUInt32BE(0);
      height = body.readUInt32BE(4);
      expect([body[8], body[9]]).toEqual([8, 0]); // 8 bits, grayscale
    }
    if (kind === "IDAT") idat.push(body);
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const data = new Uint8Array(width * height * 4); // as a canvas gives it: RGBA
  let previous = new Uint8Array(width);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (width + 1)];
    const line = new Uint8Array(width);
    for (let x = 0; x < width; x++) {
      const value = raw[y * (width + 1) + 1 + x];
      const predictor = filter === 1 ? (x > 0 ? line[x - 1] : 0) : filter === 2 ? previous[x] : 0;
      line[x] = (value + predictor) & 0xff;
      data[(y * width + x) * 4] = line[x];
    }
    previous = line;
  }
  return { width, height, data };
}

const map = lightMapFromPixels(readGrayPng(new URL("../../public/data/lightpollution.png", import.meta.url)));
const point = (id) => atlas.points.find((p) => p.id === id);

describe("nakedEyeLimit (Crumey 2014)", () => {
  it("gives Crumey's own example: 21.83 mag/arcsec² with F = 2 is 6.18", () => {
    expect(nakedEyeLimit(21.83).limitMag).toBeCloseTo(6.18, 2);
  });

  it("matches the F = 2 values that Wikipedia tabulates from Crumey", () => {
    // "Limiting magnitude", oldid 1381581221: 18.5 → 5.0, 19.5 → 5.3, 20.5 → 5.7, 21.5 → 6.0
    for (const [sky, limit] of [
      [18.5, 5.0],
      [19.5, 5.3],
      [20.5, 5.7],
      [21.5, 6.0],
    ]) {
      expect(nakedEyeLimit(sky).limitMag).toBeCloseTo(limit, 1);
    }
  });

  it("has no jumps where it switches from one line to the next", () => {
    for (const edge of [19.82, 21.51]) {
      const below = nakedEyeLimit(edge - 1e-6).limitMag;
      const above = nakedEyeLimit(edge + 1e-6).limitMag;
      expect(Math.abs(above - below)).toBeLessThan(0.002);
    }
  });

  it("says when the sky is brighter than Crumey's lines cover", () => {
    expect(nakedEyeLimit(17.5).extrapolated).toBe(true);
    expect(nakedEyeLimit(18.3).extrapolated).toBe(false);
  });

  it("a more experienced observer (lower F) sees fainter stars", () => {
    expect(nakedEyeLimit(20, 1.4).limitMag).toBeGreaterThan(nakedEyeLimit(20, 2).limitMag);
  });
});

describe("zenithSkyMag", () => {
  it("is the natural sky without lights, and 0.75 brighter when they double it", () => {
    expect(zenithSkyMag(0)).toBe(NATURAL_SKY_MAG);
    expect(zenithSkyMag(1)).toBeCloseTo(NATURAL_SKY_MAG - 2.5 * Math.log10(2), 6);
  });
});

describe("bortleClass", () => {
  it("follows the table's sky brightness column", () => {
    expect(bortleClass(21.9)).toBe(1);
    expect(bortleClass(21.0)).toBe(4);
    expect(bortleClass(18.3)).toBe(7);
    expect(bortleClass(17.5)).toBe(8);
  });
});

describe("airMass (Kasten and Young 1989)", () => {
  it("is 1 straight up, 2 at 30° and about 38 at the horizon", () => {
    expect(airMass(90)).toBeCloseTo(1, 3);
    expect(airMass(30)).toBeCloseTo(2, 1);
    expect(airMass(0)).toBeGreaterThan(37);
    expect(airMass(0)).toBeLessThan(39);
  });

  it("makes the limit fall towards the horizon", () => {
    expect(limitAt(5, 90)).toBeCloseTo(5, 3);
    expect(limitAt(5, 30)).toBeLessThan(limitAt(5, 60));
  });
});

describe("the 0.1° map against the full atlas", () => {
  it("decodes to the size the script writes", () => {
    expect([map.width, map.height]).toEqual([3600, 1451]);
  });

  it("reads Montevideo's limit within 0.15 magnitudes of the atlas's own pixel", () => {
    for (const id of ["fing", "plaza-independencia", "pocitos", "carrasco"]) {
      const p = point(id);
      const exact = nakedEyeLimit(zenithSkyMag(p.artificialMcd / atlas.meta.naturalMcd)).limitMag;
      const read = citySky(map, p).limitMag;
      expect(Math.abs(read - exact), id).toBeLessThan(0.15);
    }
  });

  it("finds Montevideo a bright suburban sky and the countryside dark", () => {
    const fing = citySky(map, point("fing"));
    expect(fing.limitMag).toBeGreaterThan(4.8);
    expect(fing.limitMag).toBeLessThan(5.2);
    expect(citySky(map, point("durazno-campo")).limitMag).toBeGreaterThan(6);
    expect(citySky(map, point("buenos-aires")).limitMag).toBeLessThan(fing.limitMag);
  });

  it("finds Madrid where it is (the map starts at 180° W, north up)", () => {
    expect(citySky(map, point("madrid")).skyMag).toBeLessThan(18.5);
  });

  it("has no lights outside the atlas, near the poles", () => {
    expect(artificialRatioAt(map, -75, 0)).toBe(0);
    expect(artificialRatioAt(map, 88, 0)).toBe(0);
  });
});
