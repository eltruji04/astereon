/**
 * "Add to calendar" (step 34, option A chosen by Santiago): an event of the
 * events panel becomes an entry in the phone's calendar, and the calendar
 * is the one that reminds. It needs no server and works on Android and on
 * the iPhone, even with the app closed.
 *
 * Two ways, both made here as plain text (pure functions, tested):
 * - a link that opens Google Calendar with the event already filled in
 *   (Google's "TEMPLATE" link; it cannot carry a reminder, so Google uses
 *   the person's default one)
 * - an .ics file (iCalendar, RFC 5545), which the iPhone's calendar and
 *   most others open, with its own alarm
 *
 * What reminds when (agreed with Santiago):
 * - ISS pass: 15 minutes before it appears
 * - eclipse: 1 hour before it begins
 * - conjunction and meteor shower: at sunset that night
 * - full and new Moon: an all-day entry, no alarm
 */

import { nightAround } from "../../astro/events.js";
import { describeEvent } from "./eventText.js";
import { placeLabel, placeName } from "../placeChoice.js";

const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;

/**
 * What goes in the calendar for an event.
 *
 * @param {object} event from src/astro/skyEvents.js
 * @param {object} texts from i18n
 * @param {{latDeg: number, lonDeg: number, timeZone: string}} location
 * @param {string} appUrl the app's address, added to the description
 * @returns {{uid: string, title: string, details: string, place: string, allDay: boolean,
 *   start: Date, end: Date, day: string | null, alarmMinutes: number | null}}
 *   day: "2026-12-23" for all-day entries (in the place's time zone)
 */
export function calendarEntry(event, texts, location, appUrl) {
  const t = texts.calendar;
  const { title, detail } = describeEvent(event, texts, location);
  // Conjunctions and showers start in the dark: the night they are in began at this sunset
  const sunsetBefore = (date) => nightAround(date, location).sunset;
  const minutesBetween = (a, b) => Math.max(0, Math.round((b - a) / MINUTE_MS));

  let start;
  let end;
  let alarmMinutes = null;
  let note = t.entryNote(placeName(texts, location));
  switch (event.type) {
    case "issPass":
      start = event.pass.visible.start.date;
      end = event.pass.visible.end.date;
      alarmMinutes = 15;
      note = t.issNote;
      break;
    case "solarEclipse":
    case "lunarEclipse":
      start = event.begin;
      end = event.end;
      alarmMinutes = 60;
      break;
    case "conjunction":
      start = event.date;
      end = new Date(event.date.getTime() + HOUR_MS);
      alarmMinutes = minutesBetween(sunsetBefore(start), start);
      break;
    case "meteors":
      start = event.night.from;
      end = event.night.to;
      alarmMinutes = minutesBetween(sunsetBefore(start), start);
      break;
    default:
      // Full and new Moon: the whole day, no alarm
      start = event.date;
      end = event.date;
  }
  const allDay = event.type === "moonPhase";
  return {
    uid: `${event.type}-${compactUtc(event.date)}@astereon`,
    title,
    details: `${detail}\n\n${note}\n${appUrl}`,
    place: placeLabel(texts, location),
    allDay,
    start,
    end,
    day: allDay ? localDay(event.date, location.timeZone) : null,
    alarmMinutes,
  };
}

/** "2026-12-23" for a moment, as a calendar day in a time zone. */
function localDay(date, timeZone) {
  // "en-CA" writes dates as YYYY-MM-DD
  return date.toLocaleDateString("en-CA", { timeZone });
}

/** "20261212T233100Z": a moment in UTC, as calendars write it. */
function compactUtc(date) {
  return date.toISOString().replace(/\.\d{3}/, "").replace(/[-:]/g, "");
}

/** "20261223" and the day after, for all-day entries. */
function compactDays(day) {
  const first = day.replace(/-/g, "");
  const next = new Date(`${day}T12:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return [first, next.toISOString().slice(0, 10).replace(/-/g, "")];
}

/**
 * Link that opens Google Calendar with the event filled in.
 *
 * @param {ReturnType<typeof calendarEntry>} entry
 * @param {string} timeZone shown by Google for the times
 */
export function googleCalendarUrl(entry, timeZone) {
  const dates = entry.allDay ? compactDays(entry.day).join("/") : `${compactUtc(entry.start)}/${compactUtc(entry.end)}`;
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: entry.title,
    dates,
    details: entry.details,
    location: entry.place,
    ctz: timeZone,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

/** Text inside an .ics field: backslash, semicolon, comma and line breaks escaped (RFC 5545, 3.3.11). */
function icsText(text) {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/**
 * Lines longer than 75 bytes are folded: cut, and continued on the next
 * line after one space (RFC 5545, 3.1). Never inside a letter like "á",
 * which takes 2 bytes.
 */
function foldLine(line) {
  const encoder = new TextEncoder();
  const parts = [];
  let current = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    const limit = parts.length === 0 ? 75 : 74; // continuation lines start with a space
    if (bytes + size > limit) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += char;
    bytes += size;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

/**
 * The .ics file for an entry.
 *
 * @param {ReturnType<typeof calendarEntry>} entry
 * @param {Date} [now] when the file is made (its DTSTAMP)
 * @returns {string}
 */
export function icsFile(entry, now = new Date()) {
  const when = entry.allDay
    ? (() => {
        const [first, next] = compactDays(entry.day);
        return [`DTSTART;VALUE=DATE:${first}`, `DTEND;VALUE=DATE:${next}`];
      })()
    : [`DTSTART:${compactUtc(entry.start)}`, `DTEND:${compactUtc(entry.end)}`];
  const alarm =
    entry.alarmMinutes === null
      ? []
      : [
          "BEGIN:VALARM",
          "ACTION:DISPLAY",
          `DESCRIPTION:${icsText(entry.title)}`,
          `TRIGGER:-PT${entry.alarmMinutes}M`,
          "END:VALARM",
        ];
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Astereon//Astereon//ES",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${entry.uid}`,
    `DTSTAMP:${compactUtc(now)}`,
    ...when,
    `SUMMARY:${icsText(entry.title)}`,
    `DESCRIPTION:${icsText(entry.details)}`,
    `LOCATION:${icsText(entry.place)}`,
    ...alarm,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(foldLine).join("\r\n")}\r\n`;
}

/** File name for an entry, like "astereon-issPass-20261212T233100Z.ics". */
export function icsFileName(entry) {
  return `astereon-${entry.uid.replace("@astereon", "")}.ics`;
}
