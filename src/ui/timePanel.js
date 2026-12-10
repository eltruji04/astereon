/**
 * The time control (step 23, design "B"): a panel at the bottom with the
 * date and time shown, arrows to change the day, an "Ahora" button, and a
 * slider across the night, from sunset to sunrise, with the fully dark
 * part marked. Dragging it shows the sky at any moment of the night.
 *
 * Keyboard: on the slider, ← → move 10 minutes, Page Up / Page Down one
 * hour, Home / End go to sunset / sunrise.
 */

import { nightAround } from "../astro/events.js";
import { currentTime, liveState, nightFraction, pickTime, shiftDays, shiftMinutes, timeAtFraction } from "./timeState.js";

/**
 * @param {HTMLElement} element empty container
 * @param {object} options
 * @param {object} options.texts from i18n
 * @param {{latDeg: number, lonDeg: number, timeZone: string}} options.location
 * @param {() => {live: boolean, time: Date}} options.getState
 * @param {(state: object, settled: boolean) => void} options.onChange settled is
 *   false while the slider is being dragged (redraw the sky only), true once it is done
 * @returns {{update: () => void}} update: show the current state again (e.g. every minute)
 */
export function createTimePanel(element, { texts, location, getState, onChange }) {
  const t = texts.time;
  const clock = (date) => texts.formatTime(date, location.timeZone);
  element.setAttribute("aria-label", t.panel);
  element.setAttribute("role", "group");

  let dragNight = null; // while dragging, the night stays the same

  function render() {
    const state = getState();
    const time = currentTime(state);
    const night = dragNight ?? nightAround(time, location);
    const at = (date) => `${(nightFraction(date, night) * 100).toFixed(2)}%`;
    const isDark = night.darkFrom && time >= night.darkFrom && time <= night.darkTo;
    const darkBand = night.darkFrom
      ? `<div class="night-dark" style="left:${at(night.darkFrom)};width:calc(${at(night.darkTo)} - ${at(night.darkFrom)})"></div>`
      : "";
    const darkLabels = night.darkFrom
      ? `<span style="left:${at(night.darkFrom)}">${clock(night.darkFrom)}<br><small>${t.dark}</small></span>
         <span style="left:${at(night.darkTo)}">${clock(night.darkTo)}</span>`
      : "";

    element.innerHTML = `
      <div class="time-row">
        <button class="time-day" type="button" data-day="-1" aria-label="${t.previousDay}">‹</button>
        <div class="time-when" aria-live="polite">
          <span class="time-date">${texts.formatDay(time, location.timeZone)}</span>
          <span class="time-clock">${clock(time)}</span>
          <span class="time-badge ${state.live ? "is-live" : ""}">${state.live ? t.live : t.simulated}</span>
        </div>
        <button class="time-day" type="button" data-day="1" aria-label="${t.nextDay}">›</button>
        <button class="time-now" type="button" data-now aria-label="${t.nowLabel}" ${state.live ? "disabled" : ""}>${t.now}</button>
      </div>
      <div class="night-slider" role="slider" tabindex="0" aria-label="${t.slider}"
        aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(nightFraction(time, night) * 100)}"
        aria-valuetext="${t.sliderValue(clock(time), isDark)}">
        <div class="night-track"></div>
        ${darkBand}
        <div class="night-knob" style="left:${at(time)}"></div>
        <div class="night-labels" aria-hidden="true">
          <span class="first" style="left:0">${clock(night.sunset)}<br><small>${t.sunset}</small></span>
          ${darkLabels}
          <span class="last" style="left:100%">${clock(night.sunrise)}<br><small>${t.sunrise}</small></span>
        </div>
      </div>`;
  }

  function change(state, settled = true) {
    onChange(state, settled);
    render();
  }

  element.addEventListener("click", (event) => {
    const day = event.target.closest("[data-day]");
    if (day) change(shiftDays(getState(), Number(day.dataset.day)));
    else if (event.target.closest("[data-now]")) change(liveState());
  });

  // Dragging (or tapping) the slider
  element.addEventListener("pointerdown", (event) => {
    const slider = event.target.closest(".night-slider");
    if (!slider) return;
    event.preventDefault();
    // The panel is drawn again on every move, which replaces the slider:
    // follow the pointer from the panel itself, which stays
    element.setPointerCapture(event.pointerId);
    dragNight = nightAround(currentTime(getState()), location);
    const moveTo = (clientX) => {
      const box = element.querySelector(".night-slider").getBoundingClientRect();
      change(pickTime(timeAtFraction((clientX - box.left) / box.width, dragNight)), false);
    };
    moveTo(event.clientX);
    const move = (e) => moveTo(e.clientX);
    const end = () => {
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", end);
      element.removeEventListener("pointercancel", end);
      dragNight = null;
      change(getState(), true);
    };
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", end);
    element.addEventListener("pointercancel", end);
  });

  element.addEventListener("keydown", (event) => {
    if (!event.target.closest(".night-slider")) return;
    const state = getState();
    const night = nightAround(currentTime(state), location);
    const keys = {
      ArrowLeft: () => shiftMinutes(state, -10),
      ArrowRight: () => shiftMinutes(state, 10),
      ArrowDown: () => shiftMinutes(state, -10),
      ArrowUp: () => shiftMinutes(state, 10),
      PageDown: () => shiftMinutes(state, -60),
      PageUp: () => shiftMinutes(state, 60),
      Home: () => pickTime(timeAtFraction(0, night)),
      End: () => pickTime(timeAtFraction(1, night)),
    };
    if (!keys[event.key]) return;
    event.preventDefault();
    change(keys[event.key]());
    element.querySelector(".night-slider").focus();
  });

  render();
  return { update: render };
}
