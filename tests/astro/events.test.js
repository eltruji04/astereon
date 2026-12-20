/**
 * Rise, set and culmination times.
 * - Sun, Moon and planets: against NASA/JPL Horizons
 *   (tests/fixtures/horizons-events.json, from scripts/reference/fetch_horizons_events.py).
 * - Stars: against the classic formula (Meeus, "Astronomical Algorithms",
 *   chapter 15) computed with this project's own sidereal time and
 *   precession, which were checked against Astropy.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { DEG_TO_RAD, RAD_TO_DEG, hoursToDeg, normalizeDeg } from "../../src/astro/angles.js";
import {
  constellationOf,
  nearestCulmination,
  nextRiseSet,
  nightAround,
  nightsBetween,
  tonight,
} from "../../src/astro/events.js";
import { FING } from "../../src/astro/location.js";
import { precess, precessionAngles } from "../../src/astro/precession.js";
import { julianDate, localSiderealDeg } from "../../src/astro/time.js";

const horizons = JSON.parse(readFileSync(new URL("../fixtures/horizons-events.json", import.meta.url), "utf-8"));
const twilight = JSON.parse(readFileSync(new URL("../fixtures/horizons-twilight.json", import.meta.url), "utf-8"));

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;

// Catalog values (J2000) from public/data/stars.json
const CANOPUS = { kind: "star", raHours: 6.39919, decDeg: -52.69566 };
const SIRIUS = { kind: "star", raHours: 6.75248, decDeg: -16.71612 };
const ARCTURUS = { kind: "star", raHours: 14.26103, decDeg: 19.18241 };
const RIGIL_KENTAURUS = { kind: "star", raHours: 14.66076, decDeg: -60.83398 };

/** Tonight at 22:30 in Montevideo. */
const TONIGHT = new Date("2026-12-11T01:30:00Z");

describe("Sun, Moon and planets vs JPL Horizons", () => {
  // Horizons only gives whole minutes: it lists the minute just after a
  // set or a transit and just before a rise, so ours land up to 60 s away.
  // Rise and set also differ by another 30–50 s, always making the object
  // stay up longer in Horizons. Likely cause (not confirmed): its "true
  // visual horizon" also counts the dip of the horizon for the site's height.
  // Measured on 2026-12-10: at most 112 s (set), 55 s (rise), 56 s (transit).
  const toleranceMs = { rise: 2 * MINUTE_MS, set: 2 * MINUTE_MS, transit: MINUTE_MS };

  it.each(horizons.events)("$body $type at $utc", ({ body, type, utc }) => {
    const expected = new Date(utc);
    const target = { kind: "body", id: body };
    const ours =
      type === "transit"
        ? nearestCulmination(target, expected, FING).date
        : nextRiseSet(target, new Date(expected - 3 * HOUR_MS), FING, type);
    expect(Math.abs(ours - expected)).toBeLessThanOrEqual(toleranceMs[type]);
  });
});

/**
 * Meeus, chapter 15. A star rises and sets when its geometric altitude is
 * h0 = −0.5667° (refraction lifts it to 0°). The hour angle H0 at that
 * moment comes from the spherical triangle pole–zenith–star:
 *
 *   cos H0 = (sin h0 − sin φ · sin δ) / (cos φ · cos δ)
 *
 * It crosses the meridian when the local sidereal time equals its right
 * ascension, rises H0 before that and sets H0 after.
 */
function meeusTimes(star, startDate) {
  const jd = julianDate(startDate);
  const { raDeg, decDeg } = precess(hoursToDeg(star.raHours), star.decDeg, precessionAngles(jd));
  // The sky turns 360.9856° per day of ordinary (solar) time
  const SIDEREAL_DEG_PER_DAY = 360.98564736629;
  const lstDeg = localSiderealDeg(startDate, FING.lonDeg);
  const toTransitDays = normalizeDeg(raDeg - lstDeg) / SIDEREAL_DEG_PER_DAY;
  const transit = new Date(startDate.getTime() + toTransitDays * 86_400_000);

  const lat = FING.latDeg * DEG_TO_RAD;
  const dec = decDeg * DEG_TO_RAD;
  const h0 = -0.5667 * DEG_TO_RAD;
  const cosH0 = (Math.sin(h0) - Math.sin(lat) * Math.sin(dec)) / (Math.cos(lat) * Math.cos(dec));
  const h0Days = (Math.acos(cosH0) * RAD_TO_DEG) / SIDEREAL_DEG_PER_DAY;
  return {
    transit,
    transitAltDeg: 90 - Math.abs(FING.latDeg - decDeg),
    rise: new Date(transit.getTime() - h0Days * 86_400_000),
    set: new Date(transit.getTime() + h0Days * 86_400_000),
  };
}

describe("stars vs the classic formula", () => {
  // Astronomy Engine also applies nutation and aberration, which the
  // formula leaves out: they shift the times by a few seconds.
  const TOLERANCE_MS = 30_000;

  it.each([
    ["Canopus", CANOPUS],
    ["Sirius", SIRIUS],
    ["Arcturus", ARCTURUS],
  ])("%s: culmination time and altitude", (_name, star) => {
    const meeus = meeusTimes(star, TONIGHT);
    const ours = nearestCulmination(star, meeus.transit, FING);
    expect(Math.abs(ours.date - meeus.transit)).toBeLessThan(TOLERANCE_MS);
    expect(ours.altDeg).toBeCloseTo(meeus.transitAltDeg, 1);
  });

  it.each([
    ["Canopus", CANOPUS],
    ["Sirius", SIRIUS],
    ["Arcturus", ARCTURUS],
  ])("%s: rise and set", (_name, star) => {
    const meeus = meeusTimes(star, TONIGHT);
    const before = (date) => new Date(date - 2 * HOUR_MS);
    expect(Math.abs(nextRiseSet(star, before(meeus.rise), FING, "rise") - meeus.rise)).toBeLessThan(TOLERANCE_MS);
    expect(Math.abs(nextRiseSet(star, before(meeus.set), FING, "set") - meeus.set)).toBeLessThan(TOLERANCE_MS);
  });

  it("finds no rise or set for a star that never sets from Montevideo", () => {
    // Rigil Kentaurus (declination −60.8°) is closer to the south pole than
    // 90° − 34.9° = 55.1°, so it circles the pole without touching the horizon
    expect(nextRiseSet(RIGIL_KENTAURUS, TONIGHT, FING, "set")).toBeNull();
    expect(nextRiseSet(RIGIL_KENTAURUS, TONIGHT, FING, "rise")).toBeNull();
  });
});

describe("nearestCulmination", () => {
  it("says Saturn was highest earlier tonight (20:00) and Canopus will be later (01:49)", () => {
    const saturn = nearestCulmination({ kind: "body", id: "Saturn" }, TONIGHT, FING);
    expect(saturn.past).toBe(true);
    expect(Math.abs(saturn.date - new Date("2026-12-10T23:00:00Z"))).toBeLessThan(2 * MINUTE_MS);

    const canopus = nearestCulmination(CANOPUS, TONIGHT, FING);
    expect(canopus.past).toBe(false);
    expect(canopus.date > TONIGHT).toBe(true);
  });
});

describe("tonight", () => {
  it("Canopus is up and does not set before sunrise", () => {
    expect(tonight(CANOPUS, TONIGHT, FING)).toEqual({ up: true, event: { type: "allNight" } });
  });

  it("a circumpolar star is up all night", () => {
    expect(tonight(RIGIL_KENTAURUS, TONIGHT, FING).event.type).toBe("allNight");
  });

  it("Jupiter rising after sunset is up until dawn, not all night", () => {
    // 25/12/2026 at 01:40 in Montevideo: Jupiter rose at about 23:30 and sets after sunrise
    const date = new Date("2026-12-25T04:40:00Z");
    expect(tonight({ kind: "body", id: "Jupiter" }, date, FING)).toEqual({ up: true, event: { type: "untilDawn" } });
  });

  it("Saturn is up and sets at about 02:00", () => {
    const { up, event } = tonight({ kind: "body", id: "Saturn" }, TONIGHT, FING);
    expect(up).toBe(true);
    expect(event.type).toBe("set");
    expect(Math.abs(event.date - new Date("2026-12-11T05:00:00Z"))).toBeLessThan(2 * MINUTE_MS);
  });

  it("Arcturus is down and rises before sunrise", () => {
    const { up, event } = tonight(ARCTURUS, TONIGHT, FING);
    expect(up).toBe(false);
    expect(event.type).toBe("rise");
    expect(event.date < new Date("2026-12-11T08:24:00Z")).toBe(true);
  });

  it("the Moon has set and only rises after sunrise", () => {
    expect(tonight({ kind: "body", id: "Moon" }, TONIGHT, FING)).toEqual({
      up: false,
      event: { type: "notTonight" },
    });
  });

  it("the Sun gets its next sunrise, ignoring the night rule", () => {
    const { up, event } = tonight({ kind: "body", id: "Sun" }, TONIGHT, FING);
    expect(up).toBe(false);
    expect(event.type).toBe("rise");
    expect(Math.abs(event.date - new Date("2026-12-11T08:24:00Z"))).toBeLessThan(2 * MINUTE_MS);
  });
});

describe("constellationOf", () => {
  it.each([
    [CANOPUS, "Carina"],
    [SIRIUS, "Canis Major"],
    [ARCTURUS, "Bootes"],
    [{ kind: "body", id: "Saturn" }, "Cetus"],
  ])("%o is in %s", (target, name) => {
    expect(constellationOf(target, TONIGHT, FING).name).toBe(name);
  });
});

describe("nightAround", () => {
  it("finds full darkness (Sun 18° below the horizon) as JPL Horizons does, within 5 s (measured: under 1 s)", () => {
    // Horizons: the Sun's altitude every minute, the −18° crossing found between two minutes
    for (const { utc, direction } of twilight.crossings) {
      const expected = new Date(utc);
      // Ask about a moment in the middle of that night
      const probe = new Date(+expected + (direction === "darkening" ? 2 : -2) * HOUR_MS);
      const night = nightAround(probe, FING);
      const ours = direction === "darkening" ? night.darkFrom : night.darkTo;
      expect(Math.abs(ours - expected)).toBeLessThan(5_000);
    }
  });

  it("at night, gives the current night: sunset before, sunrise after", () => {
    const night = nightAround(TONIGHT, FING);
    expect(night.sunset < TONIGHT && TONIGHT < night.sunrise).toBe(true);
    // Horizons: sunset 22:53 UT on Dec 10, sunrise 08:24 UT on Dec 11 (whole minutes)
    expect(Math.abs(night.sunset - new Date("2026-12-10T22:53:00Z"))).toBeLessThan(2 * MINUTE_MS);
    expect(Math.abs(night.sunrise - new Date("2026-12-11T08:24:00Z"))).toBeLessThan(2 * MINUTE_MS);
  });

  it("during the day, gives the coming night", () => {
    const noon = new Date("2026-12-10T15:00:00Z");
    const night = nightAround(noon, FING);
    expect(night.sunset > noon).toBe(true);
    expect(night.sunset - noon).toBeLessThan(12 * HOUR_MS);
  });

  it("puts full darkness inside the night, in order", () => {
    for (const date of [TONIGHT, new Date("2027-06-21T03:00:00Z")]) {
      const { sunset, darkFrom, darkTo, sunrise } = nightAround(date, FING);
      expect(sunset < darkFrom && darkFrom < darkTo && darkTo < sunrise).toBe(true);
    }
  });

  it("is longer in winter than in summer", () => {
    const length = (date) => {
      const night = nightAround(date, FING);
      return night.sunrise - night.sunset;
    };
    expect(length(new Date("2027-06-21T03:00:00Z"))).toBeGreaterThan(length(TONIGHT) + 4 * HOUR_MS);
  });
});

describe("nightsBetween", () => {
  it("gives every night that overlaps a stretch of time, in order", () => {
    // From noon on Dec 10 to noon on Dec 13: the nights of the 10th, 11th and 12th
    const nights = nightsBetween(new Date("2026-12-10T15:00:00Z"), new Date("2026-12-13T15:00:00Z"), FING);
    expect(nights).toHaveLength(3);
    for (let i = 1; i < nights.length; i++) {
      const gap = nights[i].sunset - nights[i - 1].sunset;
      expect(Math.abs(gap - 24 * HOUR_MS)).toBeLessThan(5 * MINUTE_MS);
    }
  });

  it("includes the night already under way at the start", () => {
    const nights = nightsBetween(TONIGHT, new Date(+TONIGHT + HOUR_MS), FING);
    expect(nights).toHaveLength(1);
    expect(nights[0].sunset < TONIGHT && TONIGHT < nights[0].sunrise).toBe(true);
  });

  it("is empty for a stretch of daytime", () => {
    expect(nightsBetween(new Date("2026-12-10T13:00:00Z"), new Date("2026-12-10T16:00:00Z"), FING)).toEqual([]);
  });
});
