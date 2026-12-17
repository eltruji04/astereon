/**
 * Notices while the app is open: which one shows, and when.
 */
import { describe, expect, it } from "vitest";
import { nightAround } from "../../../src/astro/events.js";
import { FING } from "../../../src/astro/location.js";
import { currentNotice, noticeId } from "../../../src/ui/events/notices.js";

const MIN = 60_000;
const point = (iso) => ({ date: new Date(iso), altDeg: 30, azDeg: 200 });
const ISS = {
  type: "issPass",
  date: new Date("2026-12-12T23:31:40Z"),
  pass: {
    visible: {
      start: point("2026-12-12T23:30:00Z"),
      highest: point("2026-12-12T23:31:40Z"),
      end: point("2026-12-12T23:33:30Z"),
    },
  },
};
const start = ISS.pass.visible.start.date;
const at = (base, minutes) => new Date(base.getTime() + minutes * MIN);

describe("currentNotice: ISS passes", () => {
  it("says how many minutes are left, from 15 minutes before", () => {
    expect(currentNotice([ISS], at(start, -16), FING)).toBeNull();
    const soon = currentNotice([ISS], at(start, -12), FING);
    expect(soon).toMatchObject({ kind: "soon", minutes: 12, event: ISS });
    // 30 s before: "in 1 min", never "in 0 min"
    expect(currentNotice([ISS], at(start, -0.5), FING).minutes).toBe(1);
  });

  it('says "now" while it is visible, and nothing once it is gone', () => {
    expect(currentNotice([ISS], at(start, 1), FING)).toMatchObject({ kind: "now", minutes: null });
    expect(currentNotice([ISS], at(ISS.pass.visible.end.date, 0.1), FING)).toBeNull();
  });

  it("stays closed once closed: all of it, or only the notice whose Ver was tapped", () => {
    const id = noticeId(ISS);
    expect(currentNotice([ISS], at(start, -5), FING, new Set([id]))).toBeNull();
    expect(currentNotice([ISS], at(start, 1), FING, new Set([id]))).toBeNull();
    const seen = new Set([`${id}:soon`]);
    expect(currentNotice([ISS], at(start, -5), FING, seen)).toBeNull();
    expect(currentNotice([ISS], at(start, 1), FING, seen)).toMatchObject({ kind: "now" });
  });

  it("recognizes a closed notice when the event's moment moves a little", () => {
    // Found again later, the same pass may peak a little apart, even in another minute
    const again = { ...ISS, date: new Date(ISS.date.getTime() + 70_000) };
    expect(noticeId(again)).not.toBe(noticeId(ISS));
    expect(currentNotice([again], at(start, -5), FING, new Set([noticeId(ISS)]))).toBeNull();
    // A pass 90 minutes later is another one
    const next = { ...ISS, date: new Date(ISS.date.getTime() + 90 * MIN) };
    expect(noticeId(next)).not.toBe(noticeId(ISS));
  });
});

describe("currentNotice: eclipses, conjunctions and meteor showers", () => {
  it("an eclipse: from 30 minutes before it begins until it ends", () => {
    const begin = new Date("2027-02-06T13:00:00Z");
    const eclipse = { type: "solarEclipse", date: at(begin, 60), begin, end: at(begin, 120) };
    expect(currentNotice([eclipse], at(begin, -31), FING)).toBeNull();
    expect(currentNotice([eclipse], at(begin, -20), FING)).toMatchObject({ kind: "soon", minutes: 20 });
    expect(currentNotice([eclipse], at(begin, 90), FING)).toMatchObject({ kind: "now" });
    expect(currentNotice([eclipse], at(begin, 121), FING)).toBeNull();
  });

  it("a conjunction: from sunset that night until an hour after its best moment", () => {
    const conjunction = {
      type: "conjunction",
      bodies: ["Moon", "Venus"],
      date: new Date("2027-01-20T01:00:00Z"),
      azDeg: 250,
    };
    const { sunset } = nightAround(conjunction.date, FING);
    expect(currentNotice([conjunction], at(sunset, -5), FING)).toBeNull();
    expect(currentNotice([conjunction], at(sunset, 5), FING)).toMatchObject({ kind: "tonight" });
    expect(currentNotice([conjunction], at(conjunction.date, 61), FING)).toBeNull();
  });

  it("a meteor shower: from sunset until the sky gets light", () => {
    const night = nightAround(new Date("2026-12-14T03:00:00Z"), FING);
    const shower = {
      type: "meteors",
      date: new Date("2026-12-14T05:39:00Z"),
      night: { from: night.darkFrom, to: night.darkTo },
    };
    expect(currentNotice([shower], at(night.sunset, -1), FING)).toBeNull();
    expect(currentNotice([shower], at(night.sunset, 1), FING)).toMatchObject({ kind: "tonight" });
    expect(currentNotice([shower], at(night.darkTo, 1), FING)).toBeNull();
  });

  it("no notice for full and new Moons", () => {
    const moon = { type: "moonPhase", phase: "full", date: new Date("2026-12-24T01:28:00Z") };
    expect(currentNotice([moon], moon.date, FING)).toBeNull();
  });

  it('shows one at a time: "now" first, then "soon", then "tonight"', () => {
    const night = nightAround(start, FING);
    const shower = { type: "meteors", date: at(start, 120), night: { from: night.darkFrom, to: night.darkTo } };
    expect(currentNotice([shower, ISS], at(start, -10), FING).event).toBe(ISS);
    expect(currentNotice([shower, ISS], at(start, 10), FING).event).toBe(shower);
  });
});
