import { describe, expect, it, vi } from "vitest";
import texts from "../../src/i18n/es.js";
import { FING } from "../../src/astro/location.js";
import { PLACE_NAMES_STORAGE_KEY, findPlaceName, nameFromAnswer, reverseUrl } from "../../src/services/placeName.js";

const MADRID = { latDeg: 40.42, lonDeg: -3.7 };
// Nominatim's answer for Madrid (asked on 14/12/2026), shortened
const MADRID_ANSWER = {
  name: "Madrid",
  address: { city: "Madrid", state: "Comunidad de Madrid", country: "España", country_code: "es" },
};

function memoryStorage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
}
const answer = (json, ok = true) => vi.fn(async () => ({ ok, json: async () => json }));

describe("reverseUrl", () => {
  it("asks at city level, in Spanish, with the rounded coordinates", () => {
    const url = new URL(reverseUrl({ latDeg: 40.4168, lonDeg: -3.7038 }));
    expect(url.origin + url.pathname).toBe("https://nominatim.openstreetmap.org/reverse");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      format: "jsonv2",
      lat: "40.42",
      lon: "-3.70",
      zoom: "10",
      "accept-language": "es",
    });
  });
});

describe("nameFromAnswer", () => {
  it("takes the city and the country", () => {
    expect(nameFromAnswer(MADRID_ANSWER)).toEqual({ name: "Madrid", country: "España" });
  });

  it("falls back to a town, a village or a bigger area", () => {
    expect(nameFromAnswer({ address: { village: "Aiguá", country: "Uruguay" } })).toEqual({
      name: "Aiguá",
      country: "Uruguay",
    });
    expect(nameFromAnswer({ address: { state: "Tierra del Fuego", country: "Argentina" } }).name).toBe(
      "Tierra del Fuego",
    );
    expect(nameFromAnswer({ error: "Unable to geocode" })).toBeNull();
  });
});

describe("findPlaceName", () => {
  it("says Montevideo there, without asking anyone", async () => {
    const fetchImpl = vi.fn();
    expect(await findPlaceName(FING, texts, { fetchImpl, storage: memoryStorage() })).toMatchObject({
      name: "Montevideo",
    });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("asks OpenStreetMap once per place and keeps the answer", async () => {
    const storage = memoryStorage();
    const fetchImpl = answer(MADRID_ANSWER);
    expect(await findPlaceName(MADRID, texts, { fetchImpl, storage })).toEqual({
      name: "Madrid",
      country: "España",
      source: "osm",
    });
    expect(await findPlaceName(MADRID, texts, { fetchImpl, storage })).toMatchObject({ name: "Madrid" });
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(JSON.parse(storage.getItem(PLACE_NAMES_STORAGE_KEY))).toEqual({
      "40.42,-3.70": { name: "Madrid", country: "España" },
    });
  });

  it("writes the coordinates when there is no answer", async () => {
    const offline = vi.fn(async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(await findPlaceName(MADRID, texts, { fetchImpl: offline, storage: memoryStorage() })).toEqual({
      name: "40,42° N · 3,70° O",
      country: null,
      source: "coords",
    });
    expect(
      (await findPlaceName(MADRID, texts, { fetchImpl: answer({}, false), storage: memoryStorage() })).source,
    ).toBe("coords");
  });
});
