// The distances, temperatures and catalog names of the stars,
// checked against Gaia (scripts/reference/fetch_gaia_stars.py) and against what the
// catalog should contain.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import texts from "../../src/i18n/es.js";
import { lightYears, parseSpectralType, temperatureK, usesTypeTable } from "../../src/astro/stellar.js";
import { MAX_DISTANCE_LY, starDesignation } from "../../src/ui/card/starText.js";

const read = (path) => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf-8"));
const { stars } = read("../../public/data/stars.json");
const gaia = read("../fixtures/gaia-stars.json").stars;

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
const share = (values, test) => values.filter(test).length / values.length;

describe("star distances (HYG, from Hipparcos)", () => {
  const checked = stars.filter((star) => star.distPc && gaia[star.hip]?.hipPlxMas > 0);

  it("are 1 / parallax of the new Hipparcos reduction (van Leeuwen 2007)", () => {
    expect(checked.length).toBeGreaterThan(1500);
    const off = checked.filter((star) => {
      const fromParallax = 1000 / gaia[star.hip].hipPlxMas;
      return Math.abs(star.distPc - fromParallax) / fromParallax > 0.01;
    });
    // HYG takes two from elsewhere: Toliman (α² Cen) and HIP 5165
    expect(off.map((star) => star.id).sort()).toEqual(["hip-5165", "toliman"]);
  });

  it("are uncertain beyond 1000 light years, so the card gives no number there", () => {
    const relativeError = (star) => gaia[star.hip].hipPlxErrMas / gaia[star.hip].hipPlxMas;
    const near = checked.filter((star) => lightYears(star.distPc) <= MAX_DISTANCE_LY).map(relativeError);
    const far = checked.filter((star) => lightYears(star.distPc) > MAX_DISTANCE_LY).map(relativeError);
    // Today: 2.2 % and 12 %
    expect(median(near)).toBeLessThan(0.03);
    expect(median(far)).toBeGreaterThan(0.1);
  });

  it("agree with Gaia DR3 for the stars the card gives a distance for", () => {
    // Only where Gaia measured well (error under 5 %): it saturates on the brightest stars
    const differences = checked
      .filter((star) => lightYears(star.distPc) <= MAX_DISTANCE_LY)
      .filter(
        (star) => gaia[star.hip].gaiaPlxMas > 0 && gaia[star.hip].gaiaPlxErrMas / gaia[star.hip].gaiaPlxMas < 0.05,
      )
      .map((star) => {
        const fromGaia = 1000 / gaia[star.hip].gaiaPlxMas;
        return Math.abs(star.distPc - fromGaia) / fromGaia;
      });
    expect(differences.length).toBeGreaterThan(800);
    // Today: 3.3 % half of them, 95 % within 18 %
    expect(median(differences)).toBeLessThan(0.05);
    expect(share(differences, (d) => d <= 0.2)).toBeGreaterThan(0.95);
  });
});

describe("star temperatures", () => {
  it("of F, G, K and M stars (from B−V) agree with Gaia DR3's spectra", () => {
    const differences = stars
      .filter((star) => !usesTypeTable(parseSpectralType(star.spect)))
      .filter((star) => star.colorIndex >= 0.295 && gaia[star.hip]?.teffGspspecK)
      .map((star) => Math.abs(temperatureK(star) - gaia[star.hip].teffGspspecK));
    expect(differences.length).toBeGreaterThan(300);
    // Today: 135 K half of them, 90 % within 360 K (the card rounds to 500 °C)
    expect(median(differences)).toBeLessThan(200);
    expect(share(differences, (d) => d <= 400)).toBeGreaterThan(0.9);
  });

  it("of O, B and A stars and F0 (from the spectral type) agree with Gaia DR3's hot-star temperatures", () => {
    const differences = stars
      .filter((star) => usesTypeTable(parseSpectralType(star.spect)) && gaia[star.hip]?.teffEsphsK)
      .map((star) => Math.abs(temperatureK(star) - gaia[star.hip].teffEsphsK) / gaia[star.hip].teffEsphsK);
    expect(differences.length).toBeGreaterThan(50);
    // Today: 9 % half of them, 80 % within 20 % (the card rounds to 1000 °C)
    expect(median(differences)).toBeLessThan(0.12);
    expect(share(differences, (d) => d <= 0.2)).toBeGreaterThan(0.75);
  });

  it("can be computed for almost every star", () => {
    expect(stars.filter((star) => temperatureK(star) === null).length).toBeLessThan(10);
  });
});

describe("star catalog names", () => {
  it("know every Greek letter and constellation of the catalog", () => {
    for (const star of stars.filter((s) => s.bayer)) {
      expect(texts.card.star.greek[star.bayer.split("-")[0]], star.id).toBeDefined();
      expect(texts.constellationGenitives[star.constellation], star.id).toBeDefined();
    }
  });

  it("has all 88 genitives", () => {
    expect(Object.keys(texts.constellationGenitives)).toHaveLength(88);
    expect(Object.keys(texts.constellationGenitives).sort()).toEqual(Object.keys(texts.constellations).sort());
  });

  it("gives every star with a Hipparcos number a name", () => {
    const without = stars.filter((star) => !starDesignation(star, texts));
    // Four companions of double stars that HYG lists apart, without any catalog number
    expect(without.every((star) => star.hip === null)).toBe(true);
    expect(without.length).toBeLessThanOrEqual(4);
  });

  it("can read the spectral type of almost every star", () => {
    expect(stars.filter((star) => !parseSpectralType(star.spect)).map((star) => star.spect)).toHaveLength(4);
  });
});
