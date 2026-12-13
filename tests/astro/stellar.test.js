import { describe, expect, it } from "vitest";
import { LY_PER_PC, kelvinToCelsius, lightYears, parseSpectralType, temperatureK } from "../../src/astro/stellar.js";

describe("parseSpectralType", () => {
  it("reads the letter, subclass and luminosity class", () => {
    expect(parseSpectralType("G2IV")).toEqual({ letter: "G", subclass: 2, lumClass: "IV", code: "G2 IV" });
    expect(parseSpectralType("B0.5III")).toEqual({ letter: "B", subclass: 0.5, lumClass: "III", code: "B0.5 III" });
  });

  it("joins Ia, Iab and Ib as supergiants, keeping how the catalog writes it", () => {
    expect(parseSpectralType("F0Ib")).toMatchObject({ lumClass: "I", code: "F0 Ib" });
    expect(parseSpectralType("B8Ia")).toMatchObject({ lumClass: "I", code: "B8 Ia" });
    expect(parseSpectralType("G5Iab/Ib")).toMatchObject({ lumClass: "I", code: "G5 Iab" });
  });

  it("keeps the first class when there are two, and skips notes", () => {
    expect(parseSpectralType("K0III-IV...")).toMatchObject({ lumClass: "III", code: "K0 III" });
    expect(parseSpectralType("B2IVne")).toMatchObject({ lumClass: "IV" });
    expect(parseSpectralType("F7:Ib-IIv SB")).toMatchObject({ letter: "F", subclass: 7, lumClass: "I" });
    expect(parseSpectralType("M3/M4III")).toMatchObject({ letter: "M", subclass: 3, lumClass: "III" });
    expect(parseSpectralType("A0m...")).toMatchObject({ letter: "A", subclass: 0, lumClass: null });
    expect(parseSpectralType("Am")).toMatchObject({ letter: "A", subclass: null, lumClass: null });
  });

  it("gives up on types it does not know", () => {
    expect(parseSpectralType("WC8 + O9I")).toBeNull(); // Wolf-Rayet (γ² Velorum)
    expect(parseSpectralType("C5II")).toBeNull(); // carbon star
    expect(parseSpectralType(undefined)).toBeNull();
  });
});

describe("temperatureK", () => {
  it("takes hot stars from Mamajek's table, by spectral type", () => {
    expect(temperatureK({ spect: "A0V", colorIndex: 0 })).toBe(9700);
    expect(temperatureK({ spect: "B0.5IV", colorIndex: -0.24 })).toBe(29000);
    expect(temperatureK({ spect: "B2.5V", colorIndex: 0.7 })).toBe(18500); // dust made it red: the type wins
    // Between B1 (26 000 K) and B1.5 (24 500 K)
    expect(temperatureK({ spect: "B1.2III", colorIndex: -0.2 })).toBeCloseTo(25400, 0);
  });

  it("takes an A star without subclass from its color, in the same table", () => {
    // B−V 0.14 is A4 V: 8250 K
    expect(temperatureK({ spect: "Am", colorIndex: 0.14 })).toBeCloseTo(8250, 6);
  });

  it("takes cooler stars from B−V with Ballesteros' formula: the Sun's B−V gives the Sun", () => {
    // Sun: B−V ≈ 0.65, effective temperature 5772 K (IAU 2015 Resolution B3)
    expect(temperatureK({ spect: "G2V", colorIndex: 0.65 })).toBeCloseTo(5778, 0);
    expect(temperatureK({ spect: "K5III", colorIndex: 1.538 })).toBeCloseTo(3737, 0);
  });

  it("needs a type or a color", () => {
    expect(temperatureK({ spect: "C", colorIndex: null })).toBeNull();
  });

  it("converts to Celsius", () => {
    expect(kelvinToCelsius(5772)).toBeCloseTo(5498.85, 6);
  });
});

describe("lightYears", () => {
  it("multiplies parsecs by 3.26156", () => {
    expect(LY_PER_PC).toBeCloseTo(648000 / Math.PI / 63241.077, 5);
    expect(lightYears(7.46)).toBeCloseTo(24.33, 2);
    expect(lightYears(undefined)).toBeNull();
  });
});

describe("temperatureK for F0", () => {
  it("uses the last row of the table (Canopus, F0 Ib)", () => {
    expect(temperatureK({ spect: "F0Ib", colorIndex: 0.164 })).toBe(7220);
  });
});
