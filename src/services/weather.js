/**
 * The weather forecast (step 30), from Open-Meteo (https://open-meteo.com):
 * free for non-commercial use, no key needed, data under CC BY 4.0. Each
 * phone asks for it itself (Open-Meteo allows browsers, and 10,000 requests
 * a day per address), at most once an hour: the last forecast is kept in
 * localStorage, which also lets the app show it without internet.
 *
 * Hour by hour (chosen by Santiago in step 30): cloud cover, chance of
 * rain, temperature and wind. Times come as seconds since 1970 (UTC), so no
 * time zone math is needed here.
 */

import { FING } from "../astro/location.js";

/** The localStorage key. The "v1" allows changing the format later. */
export const WEATHER_STORAGE_KEY = "astereon.weather.v1";

/** A forecast younger than this is not asked for again. */
export const REFRESH_MS = 60 * 60 * 1000;

const HOUR_MS = 60 * 60 * 1000;

/** The request: one day back (the start of tonight) and a week ahead. */
export function forecastUrl({ latDeg, lonDeg }) {
  const params = new URLSearchParams({
    latitude: String(latDeg),
    longitude: String(lonDeg),
    hourly: "cloud_cover,precipitation_probability,temperature_2m,wind_speed_10m",
    timeformat: "unixtime",
    timezone: "GMT",
    past_days: "1",
    forecast_days: "7",
  });
  return `https://api.open-meteo.com/v1/forecast?${params}`;
}

/**
 * Open-Meteo's answer as a list of hours.
 *
 * @param {object} data the JSON answer
 * @param {number} fetchedAt when it was downloaded (ms since 1970)
 * @returns {{fetchedAt: Date, hours: Array<{time: Date, cloudPct: number | null, rainPct: number | null,
 *   tempC: number | null, windKmh: number | null}>}}
 */
export function parseForecast(data, fetchedAt) {
  const h = data.hourly;
  const value = (list, i) => (typeof list?.[i] === "number" ? list[i] : null);
  const hours = h.time.map((seconds, i) => ({
    time: new Date(seconds * 1000),
    cloudPct: value(h.cloud_cover, i),
    rainPct: value(h.precipitation_probability, i),
    tempC: value(h.temperature_2m, i),
    windKmh: value(h.wind_speed_10m, i),
  }));
  return { fetchedAt: new Date(fetchedAt), hours };
}

/**
 * The forecast for the hour closest to a moment, or null if the forecast
 * does not reach it (more than a week ahead, or before yesterday).
 */
export function hourAt(forecast, date) {
  if (!forecast?.hours.length) return null;
  const nearest = Math.round(date.getTime() / HOUR_MS) * HOUR_MS;
  return forecast.hours.find((hour) => hour.time.getTime() === nearest) ?? null;
}

/**
 * The hours of a night: from the hour after sunset to the hour after
 * sunrise (for example 20:00 to 06:00 in December).
 *
 * @param {ReturnType<typeof parseForecast>} forecast
 * @param {{sunset: Date, sunrise: Date}} night from nightAround() in src/astro/events.js
 */
export function nightHours(forecast, { sunset, sunrise }) {
  if (!forecast) return [];
  const from = Math.ceil(sunset.getTime() / HOUR_MS) * HOUR_MS;
  const to = Math.ceil(sunrise.getTime() / HOUR_MS) * HOUR_MS;
  return forecast.hours.filter((hour) => hour.time.getTime() >= from && hour.time.getTime() <= to);
}

/** The forecast kept on this phone, or null. */
function readKept(storage) {
  try {
    const kept = JSON.parse(storage.getItem(WEATHER_STORAGE_KEY));
    return kept?.fetchedAt && kept?.data?.hourly ? kept : null;
  } catch {
    return null;
  }
}

/** Which place a kept forecast is for (step 35). Forecasts kept before step 35 are the FING's. */
const placeOf = ({ latDeg, lonDeg }) => `${latDeg},${lonDeg}`;

/**
 * The forecast: the kept one if it is less than an hour old, a new one
 * from Open-Meteo otherwise, or the kept one again if there is no
 * internet. Null if there is none at all. A forecast kept for another
 * place (since step 35 the place can change) does not count.
 *
 * @param {{latDeg: number, lonDeg: number}} location
 * @param {object} [options] for the tests: storage, fetch and the clock
 */
export async function loadWeather(
  location,
  { storage = globalThis.localStorage, fetchFn = globalThis.fetch, now = Date.now() } = {},
) {
  const place = placeOf(location);
  const saved = readKept(storage);
  const kept = saved && (saved.place ?? placeOf(FING)) === place ? saved : null;
  if (kept && now - kept.fetchedAt < REFRESH_MS) return parseForecast(kept.data, kept.fetchedAt);
  try {
    const response = await fetchFn(forecastUrl(location));
    if (!response.ok) throw new Error(`Open-Meteo answered HTTP ${response.status}`);
    const data = await response.json();
    try {
      storage.setItem(WEATHER_STORAGE_KEY, JSON.stringify({ fetchedAt: now, place, data }));
    } catch {
      // Storage full or blocked: it is just not kept
    }
    return parseForecast(data, now);
  } catch {
    return kept ? parseForecast(kept.data, kept.fetchedAt) : null;
  }
}
