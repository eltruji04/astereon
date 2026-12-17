// The Milky Way map, public/data/milkyway.png, made by
// scripts/data/build_milkyway.py from d3-celestial's outlines. Checked against
// an independent definition: the galactic plane of the IAU, which runs
// along the middle of the Milky Way.
import { readFileSync } from "node:fs";
import { inflateSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { MILKY_WAY_LEVELS, milkyWayFromPixels, sampleMilkyWay } from "../../src/astro/milkyWay.js";

/** Decodes the 8-bit RGB PNG that the script writes into RGBA bytes, like a canvas gives them. */
function readPng(path) {
  const file = readFileSync(new URL(path, import.meta.url));
  let offset = 8;
  let width = 0;
  let height = 0;
  const parts = [];
  while (offset < file.length) {
    const length = file.readUInt32BE(offset);
    const type = file.toString("latin1", offset + 4, offset + 8);
    const data = file.subarray(offset + 8, offset + 8 + length);
    if (type === "IHDR") {
      width = data.readUInt32BE(0);
      height = data.readUInt32BE(4);
      expect([data[8], data[9]]).toEqual([8, 2]); // 8 bits, RGB
    }
    if (type === "IDAT") parts.push(data);
    offset += 12 + length;
  }
  const raw = inflateSync(Buffer.concat(parts));
  const stride = width * 3;
  const rgba = new Uint8Array(width * height * 4);
  let previous = new Uint8Array(stride);
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const row = new Uint8Array(stride);
    for (let i = 0; i < stride; i++) {
      const a = i >= 3 ? row[i - 3] : 0;
      const b = previous[i];
      const c = i >= 3 ? previous[i - 3] : 0;
      let predictor = 0;
      if (filter === 1) predictor = a;
      else if (filter === 2) predictor = b;
      else if (filter === 3) predictor = (a + b) >> 1;
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        predictor = pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
      }
      row[i] = (line[i] + predictor) & 0xff;
    }
    for (let x = 0; x < width; x++) rgba.set([row[3 * x], row[3 * x + 1], row[3 * x + 2], 255], (y * width + x) * 4);
    previous = row;
  }
  return { width, height, data: rgba };
}

const map = milkyWayFromPixels(readPng("../../public/data/milkyway.png"));

/**
 * Galactic to J2000 equatorial coordinates. The matrix turns equatorial
 * vectors into galactic ones (ESA, The Hipparcos and Tycho Catalogues,
 * vol. 1, §1.5.3, eq. 1.5.11); its transpose goes back.
 */
const A_G = [
  [-0.0548755604, -0.87343709, -0.4838350155],
  [0.4941094279, -0.44482963, 0.7469822445],
  [-0.867666149, -0.1980763734, 0.4559837762],
];
function galacticToJ2000(lDeg, bDeg) {
  const l = (lDeg * Math.PI) / 180;
  const b = (bDeg * Math.PI) / 180;
  const g = [Math.cos(b) * Math.cos(l), Math.cos(b) * Math.sin(l), Math.sin(b)];
  const e = [0, 1, 2].map((i) => A_G[0][i] * g[0] + A_G[1][i] * g[1] + A_G[2][i] * g[2]);
  return { raDeg: (Math.atan2(e[1], e[0]) * 180) / Math.PI, decDeg: (Math.asin(e[2]) * 180) / Math.PI };
}
const levelAt = (lDeg, bDeg) => {
  const { raDeg, decDeg } = galacticToJ2000(lDeg, bDeg);
  return sampleMilkyWay(map, "levels", raDeg, decDeg);
};

describe("milkyway.png", () => {
  it("is an equirectangular map of 1024 × 512 with values from 0 to 5", () => {
    expect([map.width, map.height]).toEqual([1024, 512]);
    expect(Math.max(...map.levels.filter((v, i) => i % 7 === 0))).toBeLessThanOrEqual(MILKY_WAY_LEVELS);
    expect(map.levels.some((v) => v >= 4.99)).toBe(true);
  });

  it("puts the galactic center (l = 0°, b = 0°) where the IAU says: RA 17h45.6m, Dec −28°56′", () => {
    const { raDeg, decDeg } = galacticToJ2000(0, 0);
    expect((raDeg + 360) / 15).toBeCloseTo(17.76, 2);
    expect(decDeg).toBeCloseTo(-28.94, 2);
  });

  it("has the Milky Way within 10° of the galactic plane at every galactic longitude", () => {
    for (let l = 0; l < 360; l++) {
      let best = 0;
      for (let b = -10; b <= 10; b++) best = Math.max(best, levelAt(l, b));
      expect(best, `l = ${l}°`).toBeGreaterThanOrEqual(1);
    }
  });

  it("has nothing 30° or more away from the galactic plane", () => {
    for (let l = 0; l < 360; l += 2) {
      for (const b of [-90, -60, -45, -30, 30, 45, 60, 90]) expect(levelAt(l, b), `l = ${l}°, b = ${b}°`).toBe(0);
    }
  });

  it("is at its brightest (all 5 outlines) towards the galactic center, in Sagittarius", () => {
    let best = 0;
    for (let l = -10; l <= 10; l++) for (let b = -6; b <= 2; b++) best = Math.max(best, levelAt((l + 360) % 360, b));
    expect(best).toBeGreaterThan(4.9);
  });

  it("has the Coalsack, the dark cloud next to the Southern Cross, as a hole in the band", () => {
    // Center RA 12h50m, Dec −62°30′, about 7° × 5° (Wikipedia, "Coalsack
    // Nebula", oldid 1382650201)
    expect(sampleMilkyWay(map, "levels", 12.8333 * 15, -62.5)).toBeLessThan(0.5);
    // On both sides of it along the band, 8° away, there is Milky Way
    expect(
      sampleMilkyWay(map, "levels", 12.8333 * 15 - 8 / Math.cos((62.5 * Math.PI) / 180), -62),
    ).toBeGreaterThanOrEqual(1);
    expect(
      sampleMilkyWay(map, "levels", 12.8333 * 15 + 8 / Math.cos((62.5 * Math.PI) / 180), -62),
    ).toBeGreaterThanOrEqual(1);
  });

  it("has a glow that is the outlines blurred: smooth, never brighter than the brightest outline", () => {
    let maxGlow = 0;
    for (let i = 0; i < map.glow.length; i += 3) maxGlow = Math.max(maxGlow, map.glow[i]);
    expect(maxGlow).toBeLessThanOrEqual(MILKY_WAY_LEVELS);
    expect(maxGlow).toBeGreaterThan(3);
    // Strong towards the galactic center
    const { raDeg, decDeg } = galacticToJ2000(0, 0);
    expect(sampleMilkyWay(map, "glow", raDeg, decDeg)).toBeGreaterThan(2);
  });
});
