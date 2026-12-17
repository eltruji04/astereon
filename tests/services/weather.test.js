/**
 * The weather forecast: reading Open-Meteo's answer, finding the
 * hour shown and the hours of a night, and keeping it for an hour.
 * tests/fixtures/open-meteo-2026-12-11.json is a real answer for the FING,
 * downloaded on 2026-12-11 at 12:33 UTC.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { nightAround } from "../../src/astro/events.js";
import { FING } from "../../src/astro/location.js";
import {
  REFRESH_MS,
  WEATHER_STORAGE_KEY,
  forecastUrl,
  hourAt,
  loadWeather,
  nightHours,
  parseForecast,
} from "../../src/services/weather.js";

const data = JSON.parse(readFileSync(new URL("../fixtures/open-meteo-2026-12-11.json", import.meta.url), "utf-8"));
const FETCHED = Date.UTC(2026, 11, 11, 12, 33);
const forecast = parseForecast(data, FETCHED);

/** A pretend localStorage. */
function memoryStorage() {
  const kept = new Map();
  return { getItem: (k) => kept.get(k) ?? null, setItem: (k, v) => kept.set(k, String(v)) };
}

/** A pretend fetch that answers with `answer` (or fails) and counts calls. */
function fakeFetch(answer) {
  const fn = async (url) => {
    fn.calls.push(url);
    if (answer instanceof Error) throw answer;
    return { ok: true, json: async () => answer };
  };
  fn.calls = [];
  return fn;
}

describe("forecastUrl", () => {
  it("asks for the four values shown, for the FING, a week ahead", () => {
    const url = new URL(forecastUrl(FING));
    expect(url.origin + url.pathname).toBe("https://api.open-meteo.com/v1/forecast");
    expect(url.searchParams.get("hourly")).toBe("cloud_cover,precipitation_probability,temperature_2m,wind_speed_10m");
    expect(Number(url.searchParams.get("latitude"))).toBeCloseTo(-34.91973);
    expect(url.searchParams.get("forecast_days")).toBe("7");
  });
});

describe("parseForecast and hourAt", () => {
  it("reads every hour of the answer", () => {
    expect(forecast.hours).toHaveLength(192); // 1 day back + 7 ahead
    expect(forecast.fetchedAt.getTime()).toBe(FETCHED);
  });

  it("finds tonight at 22:00 in Montevideo (01:00 UTC)", () => {
    const hour = hourAt(forecast, new Date("2026-12-12T01:00:00Z"));
    expect(hour).toEqual({
      time: new Date("2026-12-12T01:00:00Z"),
      cloudPct: 51,
      rainPct: 11,
      tempC: 20.4,
      windKmh: 23.2,
    });
    // 22:20 still counts as 22:00; 22:40 is closer to 23:00
    expect(hourAt(forecast, new Date("2026-12-12T01:20:00Z")).cloudPct).toBe(51);
    expect(hourAt(forecast, new Date("2026-12-12T01:40:00Z")).cloudPct).toBe(48);
  });

  it("says when the forecast does not reach a moment", () => {
    expect(hourAt(forecast, new Date("2027-01-01T00:00:00Z"))).toBeNull();
    expect(hourAt(null, new Date())).toBeNull();
  });

  it("keeps missing values as null", () => {
    const sparse = parseForecast({ hourly: { time: [0], cloud_cover: [null] } }, 0);
    expect(sparse.hours[0]).toMatchObject({ cloudPct: null, rainPct: null });
  });
});

describe("nightHours", () => {
  it("lists tonight from the hour after sunset to the hour after sunrise", () => {
    const night = nightAround(new Date("2026-12-12T01:00:00Z"), FING); // sunset 19:51, sunrise 05:24
    const hours = nightHours(forecast, night);
    const local = (h) =>
      h.time.toLocaleTimeString("es-UY", { timeZone: FING.timeZone, hour: "2-digit", hourCycle: "h23" });
    expect(local(hours[0])).toBe("20");
    expect(local(hours.at(-1))).toBe("06");
    expect(hours).toHaveLength(11);
  });
});

describe("loadWeather", () => {
  it("asks Open-Meteo and keeps the answer", async () => {
    const storage = memoryStorage();
    const fetchFn = fakeFetch(data);
    const loaded = await loadWeather(FING, { storage, fetchFn, now: FETCHED });
    expect(fetchFn.calls).toHaveLength(1);
    expect(loaded.hours).toHaveLength(192);
    expect(JSON.parse(storage.getItem(WEATHER_STORAGE_KEY)).fetchedAt).toBe(FETCHED);
  });

  it("does not ask again within the hour", async () => {
    const storage = memoryStorage();
    await loadWeather(FING, { storage, fetchFn: fakeFetch(data), now: FETCHED });
    const fetchFn = fakeFetch(data);
    await loadWeather(FING, { storage, fetchFn, now: FETCHED + REFRESH_MS - 1 });
    expect(fetchFn.calls).toHaveLength(0);
    await loadWeather(FING, { storage, fetchFn, now: FETCHED + REFRESH_MS + 1 });
    expect(fetchFn.calls).toHaveLength(1);
  });

  it("shows the kept forecast without internet, and nothing if there is none", async () => {
    const storage = memoryStorage();
    await loadWeather(FING, { storage, fetchFn: fakeFetch(data), now: FETCHED });
    const offline = fakeFetch(new Error("offline"));
    const later = await loadWeather(FING, { storage, fetchFn: offline, now: FETCHED + 5 * REFRESH_MS });
    expect(later.fetchedAt.getTime()).toBe(FETCHED);
    expect(await loadWeather(FING, { storage: memoryStorage(), fetchFn: offline, now: FETCHED })).toBeNull();
  });

  // The place can change (the GPS)
  const MADRID = { latDeg: 40.42, lonDeg: -3.7 };

  it("asks again for another place, even within the hour, and never shows another place's forecast", async () => {
    const storage = memoryStorage();
    await loadWeather(FING, { storage, fetchFn: fakeFetch(data), now: FETCHED });
    const fetchFn = fakeFetch(data);
    await loadWeather(MADRID, { storage, fetchFn, now: FETCHED + 1000 });
    expect(fetchFn.calls).toHaveLength(1);
    expect(new URL(fetchFn.calls[0]).searchParams.get("latitude")).toBe("40.42");
    expect(JSON.parse(storage.getItem(WEATHER_STORAGE_KEY)).place).toBe("40.42,-3.7");
    // Back at the FING without internet: Madrid's forecast is not shown
    const offline = fakeFetch(new Error("offline"));
    expect(await loadWeather(FING, { storage, fetchFn: offline, now: FETCHED + 2000 })).toBeNull();
  });

  it("a forecast kept without a place (before the GPS) is the FING's", async () => {
    const storage = memoryStorage();
    storage.setItem(WEATHER_STORAGE_KEY, JSON.stringify({ fetchedAt: FETCHED, data }));
    const fetchFn = fakeFetch(data);
    expect((await loadWeather(FING, { storage, fetchFn, now: FETCHED + 1000 })).fetchedAt.getTime()).toBe(FETCHED);
    expect(fetchFn.calls).toHaveLength(0);
    await loadWeather(MADRID, { storage, fetchFn, now: FETCHED + 1000 });
    expect(fetchFn.calls).toHaveLength(1);
  });
});
