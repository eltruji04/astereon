/**
 * Where the sky is computed from (step 35): Montevideo or the phone's GPS,
 * remembered between visits, rounded to 0.01°, with the landscape only in
 * Montevideo.
 */
import { describe, expect, it } from "vitest";
import { FING } from "../../src/astro/location.js";
import texts from "../../src/i18n/es.js";
import {
  MONTEVIDEO,
  PLACE_STORAGE_KEY,
  WHERE_IDS,
  askPosition,
  chosenWhere,
  gpsAlreadyAllowed,
  hasLandscape,
  loadPlaceChoice,
  placeKey,
  placeLabel,
  placeLocation,
  placeName,
  savePlaceChoice,
  whereLine,
} from "../../src/ui/placeChoice.js";

/** A pretend localStorage, so the tests do not need a browser. */
function memoryStorage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, String(v)) };
}

/** A pretend GPS: answers with a position or an error code (1 = permission denied). */
const fakeGps = (answer) => ({
  getCurrentPosition(ok, fail, options) {
    fakeGps.options = options;
    if (typeof answer === "number") fail({ code: answer });
    else ok({ coords: answer });
  },
});

describe("place choice (step 35)", () => {
  it("starts in Montevideo, at the FING, in Montevideo's time zone", () => {
    expect(loadPlaceChoice(memoryStorage())).toEqual({ mode: "montevideo" });
    const location = placeLocation({ mode: "montevideo" }, "Europe/Madrid");
    expect(location).toBe(MONTEVIDEO);
    expect(location).toMatchObject({ id: "montevideo", latDeg: FING.latDeg, lonDeg: FING.lonDeg });
    expect(location.timeZone).toBe("America/Montevideo");
  });

  it("with the GPS, uses the phone's time zone and sea level", () => {
    const location = placeLocation({ mode: "gps", latDeg: 40.42, lonDeg: -3.7 }, "Europe/Madrid");
    expect(location).toEqual({ id: "gps", latDeg: 40.42, lonDeg: -3.7, heightM: 0, timeZone: "Europe/Madrid" });
  });

  it("remembers the GPS place between visits", () => {
    const storage = memoryStorage();
    savePlaceChoice({ mode: "gps", latDeg: -34.88, lonDeg: -56.06 }, storage);
    expect(JSON.parse(storage.getItem(PLACE_STORAGE_KEY))).toEqual({ mode: "gps", latDeg: -34.88, lonDeg: -56.06 });
    expect(loadPlaceChoice(storage)).toEqual({ mode: "gps", latDeg: -34.88, lonDeg: -56.06 });
  });

  it("ignores anything unexpected, and works without storage", () => {
    const storage = memoryStorage();
    for (const bad of ["{", '"gps"', '{"mode":"gps"}', '{"mode":"gps","latDeg":70,"lonDeg":20}', '{"mode":"gps","latDeg":10,"lonDeg":200}']) {
      storage.setItem(PLACE_STORAGE_KEY, bad);
      expect(loadPlaceChoice(storage)).toEqual({ mode: "montevideo" });
    }
    const broken = {
      getItem() {
        throw new Error("blocked");
      },
      setItem() {
        throw new Error("blocked");
      },
    };
    expect(loadPlaceChoice(broken)).toEqual({ mode: "montevideo" });
    expect(() => savePlaceChoice({ mode: "montevideo" }, broken)).not.toThrow();
  });

  it("keeps the landscape in Montevideo and draws a flat ground elsewhere", () => {
    expect(hasLandscape(FING)).toBe(true);
    expect(hasLandscape({ latDeg: -34.91, lonDeg: -56.14 })).toBe(true); // Pocitos
    expect(hasLandscape({ latDeg: -34.88, lonDeg: -56.06 })).toBe(true); // Carrasco, 11 km
    expect(hasLandscape({ latDeg: -34.78, lonDeg: -55.82 })).toBe(false); // Atlántida, 35 km
    expect(hasLandscape({ latDeg: 40.42, lonDeg: -3.7 })).toBe(false); // Madrid
  });

  it("changes the cache key when the place or its time zone changes", () => {
    const madrid = placeLocation({ mode: "gps", latDeg: 40.42, lonDeg: -3.7 }, "Europe/Madrid");
    expect(placeKey(madrid)).not.toBe(placeKey(MONTEVIDEO));
    expect(placeKey(madrid)).not.toBe(placeKey({ ...madrid, timeZone: "UTC" }));
  });

  it("names the place in texts, and gives coordinates for a calendar", () => {
    expect(placeName(texts, FING)).toBe("Montevideo");
    const madrid = placeLocation({ mode: "gps", latDeg: 40.42, lonDeg: -3.7 }, "Europe/Madrid");
    expect(placeName(texts, madrid)).toBe("tu ubicación");
    expect(texts.events.subtitle(placeName(texts, madrid))).toBe("Los próximos 3 meses, vistos desde tu ubicación");
    expect(placeLabel(texts, MONTEVIDEO)).toBe("Montevideo");
    expect(placeLabel(texts, madrid)).toBe("40,42° N · 3,70° O");
    expect(texts.place.coords(-34.92, -56.17)).toBe("34,92° S · 56,17° O");
  });
});

describe("askPosition", () => {
  it("rounds the GPS position to 0.01° (about 1 km)", async () => {
    const answer = await askPosition(fakeGps({ latitude: -34.919734, longitude: -56.166871 }));
    expect(answer).toEqual({ ok: true, choice: { mode: "gps", latDeg: -34.92, lonDeg: -56.17 } });
    // A rough, recent position is enough
    expect(fakeGps.options.enableHighAccuracy).toBe(false);
  });

  it("says why it could not", async () => {
    expect(await askPosition(fakeGps(1))).toEqual({ ok: false, reason: "denied" });
    expect(await askPosition(fakeGps(2))).toEqual({ ok: false, reason: "unavailable" });
    expect(await askPosition(fakeGps(3))).toEqual({ ok: false, reason: "unavailable" });
    expect(await askPosition(undefined)).toEqual({ ok: false, reason: "unsupported" });
  });

  it("does not use places closer to the poles than 65°", async () => {
    expect(await askPosition(fakeGps({ latitude: 69.65, longitude: 18.96 }))).toEqual({ ok: false, reason: "polar" });
    expect(await askPosition(fakeGps({ latitude: -77.85, longitude: 166.67 }))).toEqual({ ok: false, reason: "polar" });
    expect((await askPosition(fakeGps({ latitude: 64.15, longitude: -21.94 }))).ok).toBe(true);
  });

  it("every error has a text", () => {
    for (const reason of ["unsupported", "denied", "unavailable", "polar"]) {
      expect(texts.layers.place.errors[reason]).toBeTruthy();
    }
  });
});

describe("gpsAlreadyAllowed", () => {
  it("is true only when the browser already allows it", async () => {
    const permissions = (state) => ({ query: async () => ({ state }) });
    expect(await gpsAlreadyAllowed(permissions("granted"))).toBe(true);
    expect(await gpsAlreadyAllowed(permissions("prompt"))).toBe(false);
    expect(await gpsAlreadyAllowed(permissions("denied"))).toBe(false);
    expect(await gpsAlreadyAllowed(undefined)).toBe(false);
  });
});

describe("Desde dónde mirás (step 38)", () => {
  const gps = { id: "gps", latDeg: 40.42, lonDeg: -3.7, heightM: 0, timeZone: "Europe/Madrid" };
  const carrasco = { ...gps, latDeg: -34.88, lonDeg: -56.05, timeZone: "America/Montevideo" };

  it("lights the landscape in Montevideo, and 'Mi ubicación' with the GPS", () => {
    expect(WHERE_IDS).toEqual(["fing", "pocitos", "gps"]);
    expect(chosenWhere(MONTEVIDEO, "fing")).toBe("fing");
    expect(chosenWhere(MONTEVIDEO, "pocitos")).toBe("pocitos");
    expect(chosenWhere(FING, "pocitos")).toBe("pocitos"); // tests pass FING without id
    expect(chosenWhere(gps, "pocitos")).toBe("gps");
    expect(chosenWhere(carrasco, "fing")).toBe("gps");
  });

  it("every button has a name, and each landscape a line saying where it is", () => {
    for (const id of WHERE_IDS) expect(texts.layers.place.options[id]).toBeTruthy();
    expect(whereLine(texts, { location: MONTEVIDEO, status: null, landscapeId: "fing" })).toEqual({
      text: texts.layers.place.where.fing,
      error: false,
      refresh: false,
    });
    expect(whereLine(texts, { location: MONTEVIDEO, status: null, landscapeId: "pocitos" }).text).toBe(
      texts.layers.place.where.pocitos,
    );
  });

  it("with the GPS, the coordinates, the distance to the FING and 'Actualizar'", () => {
    const line = whereLine(texts, { location: carrasco, status: null, landscapeId: "fing" });
    expect(line.refresh).toBe(true);
    expect(line.text).toContain("34,88° S");
    expect(line.text).toContain("a 12 km de la FING");
  });

  it("while searching or after an error, says so (the error marked)", () => {
    expect(whereLine(texts, { location: MONTEVIDEO, status: "searching", landscapeId: "fing" })).toEqual({
      text: texts.layers.place.searching,
      error: false,
      refresh: false,
    });
    const denied = whereLine(texts, { location: gps, status: "denied", landscapeId: "fing" });
    expect(denied).toEqual({ text: texts.layers.place.errors.denied, error: true, refresh: false });
  });
});
