/**
 * Guided tours (step 46, design "A", chosen by Santiago): the card at the
 * bottom, in the place of the time control, while a tour runs. The tour's
 * name and "3 / 8", a progress bar, the object's name, what it is and where
 * to look, why it is worth a look, and "‹", "Ver ficha" and "Siguiente".
 *
 * Like pointing the phone (step 44), a tour is one step in the browser
 * history: "back" (or X) leaves it. A card opened over it is one step
 * more, so "back" closes the card first and the tour goes on.
 */

import { closeOpenSheet } from "../sheet.js";
import { tourIcon } from "./toursPanel.js";

const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

/**
 * @param {HTMLElement} element
 * @param {object} options
 * @param {object} options.texts from i18n
 * @param {() => void} options.onPrevious
 * @param {() => void} options.onNext
 * @param {() => void} options.onCard opens the stop's card
 * @param {() => void} options.onExit the tour ended
 */
export function createTourCard(element, { texts, onPrevious, onNext, onCard, onExit }) {
  const t = texts.tours;
  element.setAttribute("role", "region");
  element.setAttribute("aria-label", t.buttonLabel);
  element.hidden = true;
  let open = false;
  let leaving = false;

  element.addEventListener("click", (event) => {
    const action = event.target.closest("[data-action]")?.dataset.action;
    if (action === "previous") onPrevious();
    else if (action === "next") onNext();
    else if (action === "card") onCard();
    else if (action === "exit") exit();
  });

  /** Leaves by going back in history (a card open over the tour first). */
  function exit() {
    if (!open) return;
    if (history.state?.astereonSheet || history.state?.astereonTour) {
      leaving = true;
      history.back();
    } else {
      finishExit();
    }
  }

  function finishExit() {
    if (!open) return;
    open = false;
    element.hidden = true;
    document.body.classList.remove("touring");
    onExit();
  }

  window.addEventListener("popstate", (event) => {
    if (!open) return;
    if (!event.state?.astereonTour) {
      leaving = false;
      finishExit();
    } else if (leaving) {
      history.back(); // the card closed; now leave the tour too
    }
  });

  return {
    /** Starts a tour: closes the open panel first (its history step goes away). */
    async open() {
      await closeOpenSheet();
      if (!open) history.pushState({ astereonTour: true }, "");
      open = true;
      leaving = false;
      element.hidden = false;
      document.body.classList.add("touring");
    },
    exit,
    /**
     * @param {{name: string, index: number, total: number, title: string, kind: string,
     *   where: string, why: string, hasCard: boolean}} stop
     */
    show({ name, index, total, title, kind, where, why, hasCard }) {
      const last = index === total - 1;
      const bar = Array.from({ length: total }, (_, i) => `<span${i <= index ? ' class="on"' : ""}></span>`).join("");
      element.innerHTML = `
        <div class="tour-head">
          ${tourIcon(18)}
          <span class="tour-name">${name}</span>
          <span class="tour-count" aria-label="${t.progress(index + 1, total)}">${t.count(index + 1, total)}</span>
          <button class="tour-exit" type="button" data-action="exit" aria-label="${t.close}">${CLOSE_ICON}</button>
        </div>
        <div class="tour-bar" aria-hidden="true">${bar}</div>
        <h2 class="tour-title" aria-live="polite">${title}</h2>
        <p class="tour-meta">${kind} · ${where}</p>
        <p class="tour-why">${why}</p>
        <div class="tour-buttons">
          <button class="tour-previous" type="button" data-action="previous" aria-label="${t.previous}"${index === 0 ? " disabled" : ""}>‹</button>
          ${hasCard ? `<button class="tour-card-link" type="button" data-action="card">${t.openCard}</button>` : ""}
          <button class="tour-next" type="button" data-action="${last ? "exit" : "next"}">${last ? t.finish : `${t.next} ›`}</button>
        </div>`;
    },
    get isOpen() {
      return open;
    },
  };
}
