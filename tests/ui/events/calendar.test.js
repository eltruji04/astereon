/**
 * "Add to calendar" (step 34): the calendar entry, the Google Calendar link
 * and the .ics file (RFC 5545) for an event.
 */
import { describe, expect, it } from "vitest";
import { nightAround } from "../../../src/astro/events.js";
import { FING } from "../../../src/astro/location.js";
import texts from "../../../src/i18n/es.js";
import { calendarEntry, googleCalendarUrl, icsFile, icsFileName } from "../../../src/ui/events/calendar.js";

const APP = "https://eltruji04.github.io/astereon/";
const point = (iso, altDeg, azDeg) => ({ date: new Date(iso), altDeg, azDeg });

// An ISS pass on the night of 12 December 2026 (made up, but realistic)
const ISS = {
  type: "issPass",
  date: new Date("2026-12-12T23:31:40Z"),
  pass: {
    visible: {
      start: point("2026-12-12T23:30:10Z", 10, 220),
      highest: point("2026-12-12T23:31:40Z", 45, 160),
      end: point("2026-12-12T23:33:30Z", 12, 100),
    },
  },
};
// Full Moon at 01:28 UTC on 24 December: still the 23rd in Montevideo
const FULL_MOON = { type: "moonPhase", phase: "full", date: new Date("2026-12-24T01:28:00Z") };
const CONJUNCTION = {
  type: "conjunction",
  bodies: ["Moon", "Jupiter"],
  date: new Date("2027-01-20T01:00:00Z"),
  sepDeg: 1.8,
  altDeg: 30,
  azDeg: 60,
};

/** The lines of an .ics file with their folds undone (RFC 5545, 3.1). */
const unfold = (ics) => ics.replace(/\r\n /g, "").split("\r\n");

describe("calendarEntry", () => {
  it("an ISS pass: while it is visible, with an alarm 15 minutes before", () => {
    const entry = calendarEntry(ISS, texts, FING, APP);
    expect(entry.title).toBe("Pasa la ISS");
    expect(entry.start).toEqual(ISS.pass.visible.start.date);
    expect(entry.end).toEqual(ISS.pass.visible.end.date);
    expect(entry.alarmMinutes).toBe(15);
    expect(entry.allDay).toBe(false);
    expect(entry.details).toContain(texts.calendar.issNote);
    expect(entry.details).toContain(APP);
    expect(entry.place).toBe("Montevideo");
  });

  it("from the GPS (step 35): the coordinates as the place, in the phone's time zone", () => {
    const madrid = { id: "gps", latDeg: 40.42, lonDeg: -3.7, heightM: 0, timeZone: "Europe/Madrid" };
    const entry = calendarEntry(ISS, texts, madrid, APP);
    expect(entry.place).toBe("40,42° N · 3,70° O");
    // 01:28 UTC is already the 24th in Madrid
    expect(calendarEntry(FULL_MOON, texts, madrid, APP).day).toBe("2026-12-24");
    expect(calendarEntry(CONJUNCTION, texts, madrid, APP).details).toContain("Visto desde tu ubicación");
  });

  it("a full Moon: all day, on Montevideo's date, without an alarm", () => {
    const entry = calendarEntry(FULL_MOON, texts, FING, APP);
    expect(entry.allDay).toBe(true);
    expect(entry.day).toBe("2026-12-23");
    expect(entry.alarmMinutes).toBeNull();
  });

  it("a conjunction: its alarm rings at sunset that night", () => {
    const entry = calendarEntry(CONJUNCTION, texts, FING, APP);
    const { sunset } = nightAround(CONJUNCTION.date, FING);
    expect(sunset < CONJUNCTION.date).toBe(true);
    expect(entry.alarmMinutes).toBe(Math.round((CONJUNCTION.date - sunset) / 60_000));
    // 22:00 in Montevideo, sunset around 20:00 in January
    expect(entry.alarmMinutes).toBeGreaterThan(90);
    expect(entry.alarmMinutes).toBeLessThan(180);
    expect(entry.end - entry.start).toBe(3_600_000);
  });

  it("an eclipse: from its beginning to its end, alarm an hour before", () => {
    const eclipse = {
      type: "lunarEclipse",
      kind: "partial",
      date: new Date("2027-07-18T16:00:00Z"),
      begin: new Date("2027-07-18T15:00:00Z"),
      end: new Date("2027-07-18T17:00:00Z"),
    };
    const entry = calendarEntry(eclipse, texts, FING, APP);
    expect([entry.start, entry.end]).toEqual([eclipse.begin, eclipse.end]);
    expect(entry.alarmMinutes).toBe(60);
  });
});

describe("googleCalendarUrl", () => {
  it("fills in Google Calendar's template with times in UTC", () => {
    const url = new URL(googleCalendarUrl(calendarEntry(ISS, texts, FING, APP), FING.timeZone));
    expect(url.origin + url.pathname).toBe("https://calendar.google.com/calendar/render");
    expect(url.searchParams.get("action")).toBe("TEMPLATE");
    expect(url.searchParams.get("text")).toBe("Pasa la ISS");
    expect(url.searchParams.get("dates")).toBe("20261212T233010Z/20261212T233330Z");
    expect(url.searchParams.get("ctz")).toBe("America/Montevideo");
    expect(url.searchParams.get("details")).toContain("hasta 45°");
  });

  it("uses whole days for an all-day entry (the last day is not included)", () => {
    const url = new URL(googleCalendarUrl(calendarEntry(FULL_MOON, texts, FING, APP), FING.timeZone));
    expect(url.searchParams.get("dates")).toBe("20261223/20261224");
  });
});

describe("icsFile", () => {
  const now = new Date("2026-12-11T20:00:00Z");

  it("is a valid iCalendar file with one event and its alarm", () => {
    const ics = icsFile(calendarEntry(ISS, texts, FING, APP), now);
    const lines = unfold(ics);
    expect(ics.endsWith("\r\n")).toBe(true);
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines).toContain("VERSION:2.0");
    expect(lines).toContain("DTSTART:20261212T233010Z");
    expect(lines).toContain("DTEND:20261212T233330Z");
    expect(lines).toContain("DTSTAMP:20261211T200000Z");
    expect(lines).toContain("UID:issPass-20261212T233140Z@astereon");
    expect(lines).toContain("TRIGGER:-PT15M");
    expect(lines.filter((line) => line.startsWith("BEGIN:")).length).toBe(3);
  });

  it("escapes commas, semicolons and line breaks", () => {
    // "a 1,8° uno del otro": a decimal comma
    const lines = unfold(icsFile(calendarEntry(CONJUNCTION, texts, FING, APP), now));
    const description = lines.find((line) => line.startsWith("DESCRIPTION:"));
    expect(description).toContain("\\n\\n");
    expect(description).toContain("\\,");
    expect(description).not.toMatch(/[^\\][,;]/);
  });

  it("folds long lines at 75 bytes, never inside a letter", () => {
    const ics = icsFile(calendarEntry(ISS, texts, FING, APP), now);
    const encoder = new TextEncoder();
    for (const line of ics.split("\r\n")) expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
    // Undoing the folds gives back the whole text, accents included
    expect(unfold(ics).join("\n")).toContain("Revisá la hora en Astereon el mismo día: la órbita");
  });

  it("an all-day entry has dates, not times, and no alarm", () => {
    const lines = unfold(icsFile(calendarEntry(FULL_MOON, texts, FING, APP), now));
    expect(lines).toContain("DTSTART;VALUE=DATE:20261223");
    expect(lines).toContain("DTEND;VALUE=DATE:20261224");
    expect(lines).not.toContain("BEGIN:VALARM");
  });

  it("names the file after the event", () => {
    expect(icsFileName(calendarEntry(ISS, texts, FING, APP))).toBe("astereon-issPass-20261212T233140Z.ics");
  });
});
