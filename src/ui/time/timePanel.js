/**
 * The time control: a panel at the bottom with the date and time
 * shown, arrows to change the day, an "Ahora" button, and a bar of 12 hours
 * whose center is always the moment shown. Dragging the bar moves the
 * hours under the center, like turning a dial; tapping it brings the tapped
 * hour to the center. The bar marks the night (sunset to sunrise) and the
 * fully dark part, and where the real "now" is.
 *
 * Keyboard: on the bar, ← → move 10 minutes, Page Up / Page Down one hour.
 *
 * A ▶ button plays the night in 20 seconds (main.js moves the
 * time); while it plays it shows ❚❚ to pause.
 *
 * Under the bar, a row with what happens during the night: the Moon
 * rising and setting, the planets coming into view or going away, the
 * ISS and the night's events (see barMarks.js), with a dot on the bar at
 * each one. Tapping one takes the time there.
 */

import { nightsBetween } from "../../astro/events.js";
import { placeKey } from "../placeChoice.js";
import { describeMark, groupMarks } from "./barMarks.js";
import {
  BAR_SPAN_MS,
  barPosition,
  currentTime,
  dragBar,
  liveState,
  pickTime,
  shiftDays,
  shiftMinutes,
} from "./timeState.js";

const HOUR_MS = 3_600_000;
const TAP_MAX_PX = 5; // a pointer that moves less than this is a tap, not a drag
const LABEL_EVERY_HOURS = 3;

/** How wide a mark's label is: its icons (12 px and a gap) and its letters (10 px JetBrains Mono: 0.6 em each). */
const markWidth = (label, icons) => icons * 14 + label.length * 6 + 2;
/** "21:44" in 10 px JetBrains Mono: 5 letters of 0.6 em. */
const CLOCK_WIDTH_PX = 30;
/** About how wide a letter of "puesta" or "salida" is (10 px Inter). */
const WORD_CHAR_PX = 5.5;
/** Space kept between the "now" word and a time next to it. */
const NOW_GAP_PX = 8;

/**
 * Whether a name centered at `centerPx` fits whole between the ends of the
 * bar (0 to `barWidthPx`), so none is shown cut in half.
 */
export function fitsInBar(centerPx, labelWidthPx, barWidthPx) {
  return centerPx - labelWidthPx / 2 >= 0 && centerPx + labelWidthPx / 2 <= barWidthPx;
}
const escapeAttribute = (text) => text.replace(/&/g, "&amp;").replace(/"/g, "&quot;");

/**
 * @param {HTMLElement} element empty container
 * @param {object} options
 * @param {object} options.texts from i18n
 * @param {{latDeg: number, lonDeg: number, timeZone: string}} options.location
 * @param {() => {live: boolean, time: Date}} options.getState
 * @param {(state: object, settled: boolean) => void} options.onChange settled is
 *   false while the bar is being dragged (redraw the sky only), true once it is done
 * @param {() => boolean} [options.isPlaying] whether the night is playing
 * @param {() => void} [options.onPlay] ▶ or ❚❚ was pressed
 * @param {() => void} [options.onPickDate] the date was tapped
 * @param {(night: {sunset: Date, sunrise: Date}) => Array<{date: Date, kind: string}>} [options.marksFor]
 *   what happens during a night (nightMarks in barMarks.js); kept until refreshMarks()
 * @param {(mark: object) => void} [options.onMark] a mark was tapped (the first, if several are
 *   together); without it, the time just moves there
 * @returns {{update: () => void, refreshMarks: () => void}} update: show the current state again
 *   (e.g. every minute); refreshMarks: compute the nights' marks again (new data arrived)
 */
// The date is a button that opens the date panel
const EDIT_ICON =
  '<svg class="time-edit" viewBox="0 0 24 24" width="12" height="12" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/></svg>';
const PLAY_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>';
const PAUSE_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor"/></svg>';

export function createTimePanel(
  element,
  { texts, location, getState, onChange, isPlaying = () => false, onPlay, onPickDate, marksFor = () => [], onMark },
) {
  const t = texts.time;
  const clock = (date) => texts.formatTime(date, location.timeZone);
  // A date of another year says its year ("sáb 20 jul 1969")
  const yearOf = (date) => {
    const year = date.toLocaleDateString(texts.locale, { timeZone: location.timeZone, year: "numeric" });
    return year === new Date().toLocaleDateString(texts.locale, { timeZone: location.timeZone, year: "numeric" })
      ? ""
      : ` ${year}`;
  };
  element.setAttribute("aria-label", t.panel);
  element.setAttribute("role", "group");

  // Finding sunsets takes a moment: keep the nights around the bar, and look
  // for more only when the bar moves past them
  // (or when the place changes)
  let cache = { from: 0, to: 0, place: "", nights: [] };
  function nightsNear(center) {
    const from = +center - BAR_SPAN_MS;
    const to = +center + BAR_SPAN_MS;
    if (from < cache.from || to > cache.to || cache.place !== placeKey(location)) {
      const margin = 12 * HOUR_MS;
      cache = { from: from - margin, to: to + margin, place: placeKey(location) };
      cache.nights = nightsBetween(new Date(cache.from), new Date(cache.to), location);
    }
    return cache.nights;
  }

  // A night's marks take a moment too (the planets are followed all night): keep them by night and place
  let marksCache = new Map();
  function marksOf(night) {
    const key = `${placeKey(location)}|${+night.sunset}`;
    if (!marksCache.has(key)) {
      if (marksCache.size > 20) marksCache.clear(); // after going through many days
      const marks = marksFor(night).map((mark) => ({ ...mark, ...describeMark(mark, texts, location) }));
      marksCache.set(key, marks);
    }
    return marksCache.get(key);
  }

  let shownGroups = []; // the marks' labels drawn last, for taps

  function render() {
    // While the night plays the panel is drawn again every frame: keep the
    // keyboard focus on ▶/❚❚ if it was there
    const playFocused = document.activeElement?.matches?.("[data-play]") && element.contains(document.activeElement);
    const state = getState();
    const time = currentTime(state);
    const at = (date) => barPosition(date, time) * 100;
    const inView = (date) => at(date) > -15 && at(date) < 115;
    const pct = (value) => `${value.toFixed(2)}%`;
    // Names are centered on their moment: one that would be cut by an end of the bar is left out
    const width = element.querySelector(".bar-scale")?.clientWidth || 300;
    const fits = (date, labelWidth) => fitsInBar((at(date) / 100) * width, labelWidth, width);
    const band = (from, to, className) =>
      `<div class="${className}" style="left:${pct(at(from))};width:${pct(at(to) - at(from))}"></div>`;
    // Where the real "now" is, when another time is shown: its word sits on
    // the same line as the sunset, dark and sunrise times, so those that
    // would touch it are left out (the bands still show where they are)
    const now = new Date();
    const showNow = !state.live && inView(now);
    const nowX = (at(now) / 100) * width;
    const nowHalfPx = (t.live.length * WORD_CHAR_PX + NOW_GAP_PX) / 2;
    const clearOfNow = (date, labelWidth) =>
      !showNow || Math.abs((at(date) / 100) * width - nowX) >= labelWidth / 2 + nowHalfPx;
    const label = (date, word = "") => {
      const labelWidth = Math.max(CLOCK_WIDTH_PX, word.length * WORD_CHAR_PX);
      return fits(date, labelWidth) && clearOfNow(date, labelWidth)
        ? `<span style="left:${pct(at(date))}">${clock(date)}${word ? `<br><small>${word}</small>` : ""}</span>`
        : "";
    };

    const nights = nightsNear(time);
    const bands = [];
    const events = [];
    for (const night of nights) {
      bands.push(band(night.sunset, night.sunrise, "bar-night"));
      if (night.darkFrom) bands.push(band(night.darkFrom, night.darkTo, "bar-dark"));
      events.push(label(night.sunset, t.sunset));
      if (night.darkFrom) events.push(label(night.darkFrom, t.dark), label(night.darkTo));
      events.push(label(night.sunrise, t.sunrise));
    }
    // What happens during the night, in a row under the bar (labels that touch become one)
    const marks = nights.flatMap(marksOf);
    // One line: what would touch the label before joins it ("☾ ♄ 00:34")
    const groups = groupMarks(marks, (date) => (at(date) / 100) * width, markWidth, clock, { rows: 1 }).filter(
      (group) => fitsInBar(group.x, group.width, width),
    );
    const dots = marks.filter((mark) => inView(mark.date)).map((mark) => `<i style="left:${pct(at(mark.date))}"></i>`);
    shownGroups = groups;
    const lane = groups.map(
      (group, index) =>
        `<span class="${group.marks.every((mark) => mark.kind === "issPass") ? "is-iss" : ""}" data-mark="${index}"
          style="left:${group.x.toFixed(1)}px;top:${64 + group.row * 16}px" title="${escapeAttribute(group.text)}">${group.icons.join("")}${group.label}</span>`,
    );

    const darkNow = nights.some((n) => n.darkFrom && time >= n.darkFrom && time <= n.darkTo);

    // Hour marks: a tick every hour, the time every 3 hours
    const hours = [];
    const firstHour = Math.ceil((+time - BAR_SPAN_MS / 2) / HOUR_MS) * HOUR_MS;
    for (let ms = firstHour; ms <= +time + BAR_SPAN_MS / 2; ms += HOUR_MS) {
      const hour = new Date(ms);
      const text = clock(hour);
      const labeled = Number(text.slice(0, 2)) % LABEL_EVERY_HOURS === 0;
      hours.push(`<i class="${labeled ? "major" : ""}" style="left:${pct(at(hour))}"></i>`);
      if (labeled && fits(hour, CLOCK_WIDTH_PX)) hours.push(`<b style="left:${pct(at(hour))}">${text}</b>`);
    }

    const nowMark = showNow ? `<div class="bar-now" style="left:${pct(at(now))}"><span>${t.live}</span></div>` : "";

    element.innerHTML = `
      <div class="time-row">
        <button class="time-day" type="button" data-day="-1" aria-label="${t.previousDay}">‹</button>
        <button class="time-when" type="button" data-pick-date aria-haspopup="dialog"
          title="${texts.specialDate.editDate}">
          <span class="time-when-text" aria-live="polite">
            <span class="time-date">${texts.formatDay(time, location.timeZone)}${yearOf(time)}${EDIT_ICON}</span>
            <span class="time-clock">${clock(time)}</span>
            <span class="time-badge ${state.live ? "is-live" : ""}">${state.live ? t.live : t.simulated}</span>
          </span>
          <span class="visually-hidden">${texts.specialDate.editDate}</span>
        </button>
        <button class="time-day" type="button" data-day="1" aria-label="${t.nextDay}">›</button>
        <button class="time-play${isPlaying() ? " is-playing" : ""}" type="button" data-play
          aria-label="${isPlaying() ? t.pause : t.play}">${isPlaying() ? PAUSE_ICON : PLAY_ICON}</button>
        <button class="time-now" type="button" data-now aria-label="${t.nowLabel}" ${state.live ? "disabled" : ""}>${t.now}</button>
      </div>
      <div class="time-bar${lane.length ? " has-marks" : ""}" role="slider" tabindex="0" aria-label="${t.slider}"
        aria-valuemin="0" aria-valuemax="1439" aria-valuenow="${minutesOfDay(clock(time))}"
        aria-valuetext="${t.sliderValue(clock(time), darkNow)}">
        <div class="bar-scale">
          <div class="bar-hours" aria-hidden="true">${hours.join("")}</div>
          <div class="bar-track"></div>
          ${bands.join("")}
          ${nowMark}
          <div class="bar-events" aria-hidden="true">${events.join("")}</div>
          <div class="bar-dots" aria-hidden="true">${dots.join("")}</div>
          <div class="bar-marks" aria-hidden="true">${lane.join("")}</div>
        </div>
        <div class="bar-needle" aria-hidden="true"></div>
      </div>`;
    if (playFocused) element.querySelector("[data-play]").focus({ preventScroll: true });
  }

  function change(state, settled = true) {
    onChange(state, settled);
    render();
  }

  element.addEventListener("click", (event) => {
    const day = event.target.closest("[data-day]");
    if (day) change(shiftDays(getState(), Number(day.dataset.day)));
    else if (event.target.closest("[data-now]")) change(liveState());
    else if (event.target.closest("[data-pick-date]")) onPickDate?.();
    else if (event.target.closest("[data-play]")) {
      onPlay?.();
      render();
    }
  });

  // Dragging the bar moves the time; tapping it brings that hour to the center
  element.addEventListener("pointerdown", (event) => {
    if (!event.target.closest(".time-bar")) return;
    event.preventDefault();
    // The panel is drawn again on every move, which replaces the bar:
    // follow the pointer from the panel itself, which stays
    element.setPointerCapture(event.pointerId);
    const box = element.querySelector(".time-bar").getBoundingClientRect();
    const start = getState();
    const startX = event.clientX;
    const mark = shownGroups[event.target.closest("[data-mark]")?.dataset.mark]?.marks[0];
    let dragging = false;
    const move = (e) => {
      const dx = e.clientX - startX;
      if (!dragging && Math.abs(dx) < TAP_MAX_PX) return;
      dragging = true;
      change(dragBar(start, dx, box.width), false);
    };
    const end = (e) => {
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", end);
      element.removeEventListener("pointercancel", end);
      if (dragging || e.type === "pointercancel") {
        change(getState(), true);
      } else if (mark) {
        // A tap on a mark: its moment comes to the center (and the view turns to it)
        if (onMark) {
          onMark(mark);
          render();
        } else change(pickTime(mark.date), true);
      } else {
        // A tap: the tapped hour comes to the center
        change(dragBar(start, box.left + box.width / 2 - e.clientX, box.width), true);
      }
    };
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", end);
    element.addEventListener("pointercancel", end);
  });

  element.addEventListener("keydown", (event) => {
    if (!event.target.closest(".time-bar")) return;
    const state = getState();
    const steps = { ArrowLeft: -10, ArrowDown: -10, ArrowRight: 10, ArrowUp: 10, PageDown: -60, PageUp: 60 };
    if (!(event.key in steps)) return;
    event.preventDefault();
    change(shiftMinutes(state, steps[event.key]));
    element.querySelector(".time-bar").focus();
  });

  render();
  return {
    update: render,
    refreshMarks() {
      marksCache = new Map();
      render();
    },
  };
}

/** "22:30" → 1350, for screen readers' slider value. */
function minutesOfDay(text) {
  const [hours, minutes] = text.split(":").map(Number);
  return hours * 60 + minutes;
}
