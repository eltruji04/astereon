/**
 * The notice inside the app (step 34, option D chosen by Santiago): while
 * the app is open, a strip at the top says what is about to happen or is
 * happening now, like "En 12 min pasa la ISS". It needs no permission and
 * works on every phone, but only with the app open (for the app closed,
 * there is "add to calendar", src/ui/events/calendar.js).
 *
 * Pure rules, tested: which notice to show at a moment.
 *
 * When (agreed with Santiago):
 * - ISS pass: from 15 minutes before it appears ("soon") and while it is
 *   visible ("now")
 * - eclipse: from 30 minutes before it begins ("soon") until it ends ("now")
 * - conjunction: from sunset that night until an hour after its best moment ("tonight")
 * - meteor shower, the night of its maximum: from sunset until the sky
 *   gets light ("tonight")
 * - full and new Moon: no notice
 *
 * Only one at a time: "now" before "soon" before "tonight", then the
 * earliest.
 */

import { nightAround } from "../../astro/events.js";

const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;

/** How long before, in minutes. */
export const ISS_NOTICE_MIN = 15;
export const ECLIPSE_NOTICE_MIN = 30;

const RANK = { now: 0, soon: 1, tonight: 2 };

/**
 * A name for an event, to remember it was closed: its kind and the minute
 * of its moment, like "issPass-29924976". Each time the events are found
 * again their moments may move by a fraction of a second, so a closed
 * notice is recognized up to 2 minutes away (isClosed).
 */
export function noticeId(event) {
  return `${event.type}-${Math.round(event.date.getTime() / MINUTE_MS)}`;
}

/** Whether the user closed this notice (all of the event's, or this kind only). */
function isClosed(event, kind, closed) {
  const minute = Math.round(event.date.getTime() / MINUTE_MS);
  for (let m = minute - 2; m <= minute + 2; m++) {
    const id = `${event.type}-${m}`;
    if (closed.has(id) || closed.has(`${id}:${kind}`)) return true;
  }
  return false;
}

/**
 * When an event's notice shows, and as what.
 *
 * @returns {Array<{kind: "soon" | "now" | "tonight", from: Date, to: Date, startsAt?: Date}>}
 */
function windows(event, location) {
  switch (event.type) {
    case "issPass": {
      const { start, end } = event.pass.visible;
      return [
        { kind: "soon", from: new Date(start.date - ISS_NOTICE_MIN * MINUTE_MS), to: start.date, startsAt: start.date },
        { kind: "now", from: start.date, to: end.date },
      ];
    }
    case "solarEclipse":
    case "lunarEclipse":
      return [
        { kind: "soon", from: new Date(event.begin - ECLIPSE_NOTICE_MIN * MINUTE_MS), to: event.begin, startsAt: event.begin },
        { kind: "now", from: event.begin, to: event.end },
      ];
    case "conjunction":
      return [
        {
          kind: "tonight",
          from: nightAround(event.date, location).sunset,
          to: new Date(event.date.getTime() + HOUR_MS),
        },
      ];
    case "meteors": {
      const { sunset } = nightAround(event.night.from, location);
      return [{ kind: "tonight", from: sunset, to: event.night.to }];
    }
    default:
      return [];
  }
}

/**
 * The notice to show now, or null.
 *
 * @param {Array} events from src/astro/skyEvents.js
 * @param {Date} now
 * @param {{latDeg: number, lonDeg: number}} location
 * @param {Set<string>} [closed] notices the user closed: an event's id (all
 *   its notices) or "id:kind" (only that one, after tapping "Ver")
 * @returns {null | {id: string, kind: "soon" | "now" | "tonight", event: object, minutes: number | null}}
 */
export function currentNotice(events, now, location, closed = new Set()) {
  const found = [];
  for (const event of events) {
    const id = noticeId(event);
    for (const window of windows(event, location)) {
      if (now < window.from || now >= window.to || isClosed(event, window.kind, closed)) continue;
      const minutes = window.startsAt ? Math.max(1, Math.ceil((window.startsAt - now) / MINUTE_MS)) : null;
      found.push({ id, kind: window.kind, event, minutes });
    }
  }
  found.sort((a, b) => RANK[a.kind] - RANK[b.kind] || a.event.date - b.event.date);
  return found[0] ?? null;
}
