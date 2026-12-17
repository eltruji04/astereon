/**
 * Checks public/data/deepsky.json (step 26), made by scripts/data/build_deepsky.py
 * from OpenNGC. The positions are checked against two independent sources:
 * SIMBAD, and Astronomy Engine (each object must fall inside the
 * constellation OpenNGC says).
 */
import { Constellation } from "astronomy-engine";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import texts from "../../src/i18n/es.js";

/**
 * J2000 positions from SIMBAD (CDS, Strasbourg), queried on 2026-12-10 with
 * Sesame (https://cds.unistra.fr/cgi-bin/nph-sesame/-oI/S?M 42): [raHours, decDeg].
 */
const SIMBAD = {
  lmc: [5.39294, -69.7561],
  smc: [0.87722, -72.8003],
  "omega-centauri": [13.44647, -47.4795],
  "47-tucanae": [0.40149, -72.0814],
  "orion-nebula": [5.58801, -5.3876],
  "carina-nebula": [10.75062, -59.6999],
  pleiades: [3.77339, 24.1139],
  "southern-pleiades": [10.70753, -64.4261],
  "jewel-box": [12.89433, -60.3711],
  "andromeda-galaxy": [0.71231, 41.2687],
  "ptolemy-cluster": [17.89647, -34.8411],
  "lagoon-nebula": [18.06028, -24.3867],
};

/** Angle between two sky positions, in degrees (haversine formula). */
function separationDeg(ra1Hours, dec1Deg, ra2Hours, dec2Deg) {
  const rad = Math.PI / 180;
  const dDec = (dec2Deg - dec1Deg) * rad;
  const dRa = (ra2Hours - ra1Hours) * 15 * rad;
  const h = Math.sin(dDec / 2) ** 2 + Math.cos(dec1Deg * rad) * Math.cos(dec2Deg * rad) * Math.sin(dRa / 2) ** 2;
  return (2 * Math.asin(Math.sqrt(h))) / rad;
}

const { meta, objects } = JSON.parse(readFileSync(new URL("../../public/data/deepsky.json", import.meta.url), "utf-8"));

describe("deepsky.json", () => {
  it("has the 12 objects chosen in step 26, each once", () => {
    expect(objects).toHaveLength(12);
    expect(new Set(objects.map((o) => o.id)).size).toBe(12);
  });

  it("says where its data comes from, and its license", () => {
    expect(meta.license).toMatch(/CC BY-SA 4.0/);
    expect(meta.sources.every((s) => s.url.startsWith("https://"))).toBe(true);
  });

  it.each(objects.map((o) => [o.id, o]))("%s has a name, a type and a size", (_id, object) => {
    expect(texts.pick(object.name)).toBeTruthy();
    expect(texts.card.deepSkyTypes[object.type]).toBeTruthy();
    const [major, minor] = object.sizeArcmin;
    expect(major).toBeGreaterThan(0);
    expect(minor).toBeGreaterThan(0);
    expect(minor).toBeLessThanOrEqual(major);
  });

  it.each(objects.map((o) => [o.id, o]))("%s lies in its constellation (Astronomy Engine)", (_id, object) => {
    expect(Constellation(object.raHours, object.decDeg).symbol).toBe(object.constellation);
  });

  it.each(objects.map((o) => [o.id, o]))("%s is where SIMBAD puts it", (id, object) => {
    const [raHours, decDeg] = SIMBAD[id];
    // Big objects have no exact center: catalogs differ by up to a tenth of
    // their size (the Pleiades, 2.5° wide, by 0.25°). Small ones within 0.1°.
    const allowedDeg = Math.max(0.1, object.sizeArcmin[0] / 60 / 10);
    expect(separationDeg(object.raHours, object.decDeg, raHours, decDeg)).toBeLessThan(allowedDeg);
  });
});
