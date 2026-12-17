/**
 * The night's note (step 32): one verdict that mixes the forecast's clouds
 * and rain (step 30), the Moon and the hours of full darkness. Only data,
 * no texts: the screen (tonightContent.js) turns it into words.
 *
 * The rules are the app's own, not an official scale. They only look at
 * the dark hours (Sun below −18°, when faint stars can be seen):
 * - An hour is "clear" with at most 30 % cloud cover and at most a 30 %
 *   chance of rain.
 * - The Moon "bothers" when it is at least half lit and up during at least
 *   half of the dark hours: then only bright stars, planets and the Moon
 *   itself are worth it.
 * - Verdict: "great" if at least 3/4 of the dark hours are clear and the
 *   Moon does not bother; "good" if at least half are clear; "fair" if at
 *   least one is; "poor" otherwise.
 * - The best stretch: the longest run of clear dark hours with the Moon
 *   down (or too thin to matter).
 */

/** Cloud cover up to this counts as a clear hour. */
export const CLEAR_MAX_CLOUD_PCT = 30;
/** Chance of rain up to this counts as a dry hour. */
export const DRY_MAX_RAIN_PCT = 30;
/** From this lit fraction the Moon brightens the sky. */
export const BRIGHT_MOON_PCT = 50;
/** Below this lit fraction the Moon does not matter at all. */
export const THIN_MOON_PCT = 15;
/** From this chance of rain (in some dark hour) the note warns about it. */
export const RAIN_WARNING_PCT = 50;

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

/**
 * @param {ReturnType<import("../../astro/tonightSky.js").tonightSky>} sky
 * @param {object | null} forecast from loadWeather()
 * @returns {{
 *   level: "great" | "good" | "fair" | "poor" | null,
 *   dark: {from: Date, to: Date, hours: number},
 *   cloudPct: number | null, rainPct: number | null, clearHours: number, forecastHours: number,
 *   sky: "clear" | "few" | "broken" | "overcast" | null, rainLikely: boolean,
 *   moon: "thin" | "down" | "setsEarly" | "risesLate" | "bright" | "dim",
 *   moonBothers: boolean,
 *   best: {from: Date, to: Date} | null,
 * }}
 *   level null: no forecast for this night. cloudPct: average in the dark hours;
 *   rainPct: highest chance of rain in them.
 */
export function nightNote(sky, forecast) {
  const { night, moon } = sky;
  // No full darkness (never in Montevideo): the night minus an hour at each end
  const dark = {
    from: night.darkFrom ?? new Date(night.sunset.getTime() + HOUR_MS),
    to: night.darkTo ?? new Date(night.sunrise.getTime() - HOUR_MS),
  };
  dark.hours = (dark.to - dark.from) / HOUR_MS;

  const moonBothers = moon.litPct >= BRIGHT_MOON_PCT && moon.darkUpFraction >= 0.5;
  const moonUpAt = (date) => moon.up.some(({ from, to }) => date >= from && date <= to);
  const moonDarkAt = (date) => moon.litPct < THIN_MOON_PCT || !moonUpAt(date);

  // The forecast's hours that overlap the dark part (each hour stands for ±30 minutes)
  const hours = (forecast?.hours ?? []).filter(
    (hour) => hour.time > dark.from - 30 * MINUTE_MS && hour.time < dark.to.getTime() + 30 * MINUTE_MS,
  );
  const isClear = (hour) =>
    hour.cloudPct !== null && hour.cloudPct <= CLEAR_MAX_CLOUD_PCT && (hour.rainPct ?? 0) <= DRY_MAX_RAIN_PCT;
  const clearHours = hours.filter(isClear).length;

  let level = null;
  if (hours.length) {
    const clearShare = clearHours / hours.length;
    if (clearShare >= 0.75 && !moonBothers) level = "great";
    else if (clearShare >= 0.5) level = "good";
    else if (clearHours > 0) level = "fair";
    else level = "poor";
  }

  // Longest run of clear hours with a dark Moon
  let best = null;
  let run = null;
  for (const hour of hours) {
    if (isClear(hour) && moonDarkAt(hour.time)) {
      run = run ? { ...run, last: hour.time } : { first: hour.time, last: hour.time };
      if (!best || run.last - run.first > best.last - best.first) best = run;
    } else {
      run = null;
    }
  }

  const clouds = hours.map((hour) => hour.cloudPct).filter((value) => value !== null);
  const rains = hours.map((hour) => hour.rainPct).filter((value) => value !== null);
  const cloudPct = clouds.length ? Math.round(clouds.reduce((a, b) => a + b, 0) / clouds.length) : null;
  const rainPct = rains.length ? Math.max(...rains) : null;
  return {
    level,
    dark,
    cloudPct,
    rainPct,
    sky: skyState(cloudPct),
    rainLikely: rainPct !== null && rainPct >= RAIN_WARNING_PCT,
    clearHours,
    forecastHours: hours.length,
    moon: moonState(moon),
    moonBothers,
    best: best && {
      from: new Date(Math.max(best.first - 30 * MINUTE_MS, dark.from)),
      to: new Date(Math.min(best.last.getTime() + 30 * MINUTE_MS, dark.to)),
    },
  };
}

/**
 * The Moon in one word, for the note:
 * - thin: less than 15 % lit, does not matter
 * - down: not up in the dark hours
 * - setsEarly / risesLate: up only in part of them (the note says when it sets or rises)
 * - bright: at least half lit, up most of the dark hours
 * - dim: up most of them, but less than half lit
 */
function moonState(moon) {
  if (moon.litPct < THIN_MOON_PCT) return "thin";
  if (moon.darkUpFraction === 0) return "down";
  if (moon.darkUpFraction < 0.5 && moon.set) return "setsEarly";
  if (moon.darkUpFraction < 0.5 && moon.rise) return "risesLate";
  return moon.litPct >= BRIGHT_MOON_PCT ? "bright" : "dim";
}

/** The average cloud cover in one word: clear (under 15 %), few (under 40 %), broken (under 70 %), overcast. */
function skyState(cloudPct) {
  if (cloudPct === null) return null;
  if (cloudPct < 15) return "clear";
  if (cloudPct < 40) return "few";
  if (cloudPct < 70) return "broken";
  return "overcast";
}
