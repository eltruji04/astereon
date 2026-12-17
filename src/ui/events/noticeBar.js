/**
 * The notice strip (step 34, design D1): under the round buttons, what is
 * about to happen or happening now, with "Ver" (shows it in the sky) and a
 * close button. Which notice, and when, is decided in src/ui/events/notices.js.
 *
 * Checked every 20 seconds while the app is open. A closed notice is
 * remembered on the phone (localStorage), so it does not come back after
 * reloading the page.
 */

import { compassIndex } from "../../astro/angles.js";
import { issPassEvents, skyEvents } from "../../astro/skyEvents.js";
import { EVENT_ICONS, describeEvent } from "./eventText.js";
import { currentNotice } from "./notices.js";
import { placeKey } from "../placeChoice.js";

const STORAGE_KEY = "astereon.notices.v1";
const CHECK_EVERY_MS = 20_000;
const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;
const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

/** Closed notices: {key: when it was closed}. Forgotten after 3 days. */
function readClosed(now) {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
    return Object.fromEntries(Object.entries(stored).filter(([, at]) => now - at < 3 * DAY_MS));
  } catch {
    return {};
  }
}

function saveClosed(closed) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(closed));
  } catch {
    // Storage blocked: closed only until the page is reloaded
  }
}

/**
 * @param {HTMLElement} element empty container for the strip
 * @param {object} options
 * @param {object} options.texts from i18n
 * @param {{latDeg: number, lonDeg: number, timeZone: string}} options.location
 * @param {() => {showers: Array, issRecord: object | null}} options.getSources
 * @param {(notice: {kind: string, event: object}) => void} options.onShow "Ver" was tapped
 * @returns {{update: () => void}}
 */
export function createNoticeBar(element, { texts, location, getSources, onShow }) {
  const t = texts.notices;
  const clock = (date) => texts.formatTime(date, location.timeZone);
  const direction = (azDeg) => texts.directions[compassIndex(azDeg)];
  element.setAttribute("role", "status");
  element.setAttribute("aria-live", "polite");

  let closed = readClosed(Date.now());
  let shown = null;

  // Finding the events takes a moment: done again every 10 minutes. From a
  // little in the past, so a pass or eclipse under way is included.
  let cache = { key: "", events: [] };
  function eventsNow(now) {
    const sources = getSources();
    const bucket = Math.floor(now / (10 * MINUTE_MS));
    const key = `${bucket}|${sources.showers.length}|${sources.issRecord ? 1 : 0}|${placeKey(location)}`;
    if (cache.key !== key) {
      const from = new Date(bucket * 10 * MINUTE_MS);
      cache = {
        key,
        events: [
          ...skyEvents(new Date(from - 3 * HOUR_MS), location, { showers: sources.showers }, 2),
          ...issPassEvents(sources.issRecord, new Date(from - 10 * MINUTE_MS), location),
        ],
      };
    }
    return cache.events;
  }

  function headline(notice) {
    const { event, kind, minutes } = notice;
    if (event.type === "issPass") return kind === "soon" ? t.issSoon(minutes) : t.issNow;
    const { title } = describeEvent(event, texts, location);
    if (kind === "soon") return t.soon(minutes, title);
    if (kind === "now") return t.now(title);
    return t.tonight(title);
  }

  function detail(notice) {
    const { event } = notice;
    switch (event.type) {
      case "issPass": {
        const { start, highest } = event.pass.visible;
        return t.issDetail(direction(start.azDeg), texts.formatNumber(Math.round(highest.altDeg), 0));
      }
      case "conjunction":
        return t.conjunctionDetail(clock(event.date), direction(event.azDeg));
      case "meteors":
        return t.meteorsDetail(clock(event.date));
      default:
        return describeEvent(event, texts, location).detail;
    }
  }

  function render(notice) {
    shown = notice;
    if (!notice) {
      element.classList.remove("open");
      element.hidden = true;
      return;
    }
    element.innerHTML = `
      <span class="notice-icon">${EVENT_ICONS[notice.event.type]}</span>
      <span class="notice-text">
        <b class="notice-title">${headline(notice)}</b>
        <span class="notice-detail">${detail(notice)}</span>
      </span>
      <button class="notice-see" type="button" data-action="see">${t.see}</button>
      <button class="notice-close" type="button" data-action="close" aria-label="${t.close}">${CLOSE_ICON}</button>`;
    element.hidden = false;
    // Next frame, so the strip slides in
    requestAnimationFrame(() => element.classList.add("open"));
  }

  function update() {
    const now = new Date();
    const notice = currentNotice(eventsNow(now), now, location, new Set(Object.keys(closed)));
    const same = shown && notice && shown.id === notice.id && shown.kind === notice.kind && shown.minutes === notice.minutes;
    if (!same && (shown || notice)) render(notice);
  }

  function close(key) {
    closed = { ...readClosed(Date.now()), [key]: Date.now() };
    saveClosed(closed);
    update();
  }

  element.addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (!action || !shown) return;
    const notice = shown;
    if (action === "see") {
      onShow(notice);
      // Only this notice: "Ahora pasa la ISS" still comes after "En 12 min"
      close(`${notice.id}:${notice.kind}`);
    } else {
      close(notice.id);
    }
  });

  update();
  setInterval(update, CHECK_EVERY_MS);
  // Back to the app after a while: check at once
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") update();
  });

  return { update };
}
