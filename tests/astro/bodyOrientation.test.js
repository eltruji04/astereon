import { readFileSync } from "node:fs";
import { Illumination } from "astronomy-engine";
import { describe, expect, it } from "vitest";
import {
  RADIUS_KM,
  bodyOrientation,
  diskDirections,
  onDisk,
  poleAngleDeg,
  surfacePoint,
} from "../../src/astro/bodyOrientation.js";
import { FING } from "../../src/astro/location.js";
import { toObserver } from "../../src/astro/solarSystem.js";
import { fitView } from "../../src/render/projection.js";

const horizons = JSON.parse(
  readFileSync(new URL("../fixtures/horizons-orientation.json", import.meta.url), "utf8"),
);
const wrap = (deg) => ((((deg + 180) % 360) + 360) % 360) - 180;
const toRad = Math.PI / 180;

describe("bodyOrientation against JPL Horizons", () => {
  for (const row of horizons.rows) {
    it(`${row.body} on ${row.utc}`, () => {
      const date = new Date(row.utc);
      const o = bodyOrientation(row.body, date);
      // Horizons: latitude perpendicular to the flattened ellipsoid (planetodetic);
      // the app: from the center (planetocentric). tan(centric) = tan(detic) · (polar/equatorial)²
      const flat = RADIUS_KM[row.body].polar / RADIUS_KM[row.body].equatorial;
      const latCentric = Math.atan(Math.tan(row.subLatDeg * toRad) * flat * flat) / toRad;
      const lonEast = row.lonPositive === "west" ? -row.subLonDeg : row.subLonDeg;

      expect(Math.abs(o.litFraction * 100 - row.litPercent)).toBeLessThan(0.05);
      expect(Math.abs(2 * o.angRadiusArcsec - row.angDiamArcsec)).toBeLessThan(0.3);
      expect(Math.abs(o.subLatDeg - latCentric)).toBeLessThan(0.01);
      expect(Math.abs(wrap(o.subLonDeg - lonEast))).toBeLessThan(0.1);
      // Horizons' pole models differ a little from the IAU 2015 ones Astronomy Engine uses.
      // Measured as how far the pole moves across the disk: an angle error times
      // cos(latitude). Seen almost pole-on (Uranus, 73° to 79°), a tiny shift of
      // the pole changes its angle a lot
      const poleShift = Math.abs(wrap(poleAngleDeg(o, date) - row.poleAngleDeg)) * Math.cos(o.subLatDeg * toRad);
      expect(poleShift).toBeLessThan(1.2);
    });
  }
});

describe("bodyOrientation", () => {
  it("gives Saturn's ring opening like Astronomy Engine's ring tilt", () => {
    // Since 2025 we see the rings' south face: the sign is ours (Illumination gives it positive)
    const date = new Date("2026-12-13T00:00:00Z");
    const o = bodyOrientation("Saturn", date);
    expect(o.subLatDeg).toBeLessThan(0);
    expect(Math.abs(o.subLatDeg)).toBeCloseTo(Math.abs(Illumination("Saturn", date).ring_tilt), 1);
  });

  it("puts the disk's center at the sub-observer point and hides the far side", () => {
    const o = bodyOrientation("Mars", new Date("2027-02-20T03:00:00Z"));
    const center = onDisk(o, surfacePoint(o, o.subLatDeg, o.subLonDeg));
    expect(center.x).toBeCloseTo(0, 9);
    expect(center.y).toBeCloseTo(0, 9);
    expect(center.z).toBeCloseTo(1, 9);
    expect(onDisk(o, surfacePoint(o, -o.subLatDeg, o.subLonDeg + 180)).z).toBeCloseTo(-1, 9);
  });

  it("shows the full Moon upside down from Montevideo, compared with the north", () => {
    // Full Moon of 24/12/2026, high in the north: Tycho (south) is at the top of
    // the screen and Mare Crisium (east) to the left
    const date = new Date("2026-12-24T03:58:00Z");
    const o = bodyOrientation("Moon", date);
    const dirs = diskDirections(o, date, toObserver(FING));
    const frame = fitView({ width: 375, height: 812 }, { ...dirs.center, fovDeg: 10 });
    const c = frame.toScreen(dirs.center.altDeg, dirs.center.azDeg);
    const ax = frame.toScreen(dirs.xAxis.altDeg, dirs.xAxis.azDeg);
    const ay = frame.toScreen(dirs.yAxis.altDeg, dirs.yAxis.azDeg);
    const toScreen = (p) => ({
      x: p.x * (ax.x - c.x) + p.y * (ay.x - c.x),
      y: p.x * (ax.y - c.y) + p.y * (ay.y - c.y),
    });
    const tycho = toScreen(onDisk(o, surfacePoint(o, -43.3, -11.2)));
    const crisium = toScreen(onDisk(o, surfacePoint(o, 17, 59.1)));
    expect(tycho.y).toBeLessThan(0);
    expect(Math.abs(tycho.y)).toBeGreaterThan(Math.abs(tycho.x));
    expect(crisium.x).toBeLessThan(0);
  });
});
