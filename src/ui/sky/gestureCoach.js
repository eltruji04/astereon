/**
 * How to move around the sky, the first time: a card in the middle of
 * the screen with three steps, one gesture each (drag to look around,
 * pinch to zoom, tap to see a card), each with a small moving drawing.
 * "Saltar" closes it; "Siguiente" goes on, and the last step says "Empezar".
 *
 * It shows once (when tonight's screen closes, or right away if it did
 * not open), and never if the user already moved the sky. Whatever
 * closes it (the buttons, Escape, "back", another panel) remembers it.
 * With a mouse the steps speak of the mouse and its wheel.
 */

import { createSheet } from "../sheet.js";
import { COACH_STEPS, markCoachDone } from "./coachSeen.js";

/**
 * @param {HTMLElement} element empty container over the whole screen
 * @param {object} options
 * @param {object} options.texts from i18n
 * @param {() => boolean} [options.usesTouch] a touch screen (else: a mouse)
 * @returns {{open: (onDone?: () => void) => void, readonly isOpen: boolean}}
 *   open: shows the first step; onDone runs once it closes, however it closes
 */
export function createGestureCoach(element, { texts, usesTouch = () => matchMedia("(pointer: coarse)").matches }) {
  const t = texts.coach;
  element.setAttribute("aria-modal", "true");
  element.setAttribute("aria-labelledby", "coach-title");
  let step = 0;
  let onDone = null;

  const sheet = createSheet(element, {
    id: "coach",
    onClose() {
      markCoachDone();
      const done = onDone;
      onDone = null;
      done?.();
    },
  });

  function render() {
    const id = COACH_STEPS[step];
    const words = t.steps[id][usesTouch() ? "touch" : "mouse"];
    const last = step === COACH_STEPS.length - 1;
    const dots = COACH_STEPS.map((_, i) => `<i class="${i === step ? "on" : ""}"></i>`).join("");
    element.innerHTML = `
      <div class="coach-card">
        <div class="coach-art coach-${id}" aria-hidden="true"><span></span><span></span></div>
        <h2 id="coach-title">${words.title}</h2>
        <p>${words.text}</p>
        <div class="coach-dots" aria-label="${t.stepOf(step + 1, COACH_STEPS.length)}" role="img">${dots}</div>
        <div class="coach-buttons">
          <button type="button" data-action="close">${t.skip}</button>
          <button type="button" class="coach-next" data-action="next">${last ? t.start : t.next}</button>
        </div>
      </div>`;
    element.querySelector(".coach-next").focus({ preventScroll: true });
  }

  element.addEventListener("click", (event) => {
    if (event.target.closest("[data-action='next']")) {
      if (step === COACH_STEPS.length - 1) sheet.close();
      else {
        step += 1;
        render();
      }
    }
  });

  return {
    open(done = null) {
      step = 0;
      onDone = done;
      render();
      sheet.open();
    },
    get isOpen() {
      return sheet.isOpen;
    },
  };
}
