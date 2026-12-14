/**
 * What the object card and the layers panel have in common: a panel over
 * the sky (on phones it slides up from the bottom) that can be closed in
 * every way the project doc asks for:
 * - a close button (any element with data-action="close"), or the Escape key
 * - dragging its handle (.card-handle) down, on phones
 * - the browser's back button, or Android's back gesture: opening a panel
 *   adds a step to the browser history, so "back" closes it instead of
 *   leaving the app
 *
 * Only one panel is open at a time: opening one closes the other, and the
 * history keeps a single step for both, so "back" always closes what is
 * on screen.
 */

/** How far (CSS px) the handle must be dragged down to close a panel. */
const DRAG_CLOSE_PX = 80;

/** Every panel created, to close the open one when another opens. */
const sheets = [];

window.addEventListener("popstate", (event) => {
  // Back was pressed (or close() went back): close whatever is open and is
  // not the panel the history now points to
  for (const sheet of sheets) {
    if (sheet.isOpen && event.state?.astereonSheet !== sheet.id) sheet.finishClose();
  }
});

window.addEventListener("keydown", (event) => {
  if (event.key === "Escape") sheets.find((sheet) => sheet.isOpen)?.close();
});

/**
 * @param {HTMLElement} element the panel; gets the "open" class while open
 * @param {object} options
 * @param {string} options.id a name for this panel, stored in the history
 * @param {() => void} [options.onClose] called once the panel has closed
 * @returns {{open: () => void, close: () => void, readonly isOpen: boolean}}
 */
export function createSheet(element, { id, onClose = () => {} }) {
  element.setAttribute("role", "dialog");
  element.inert = true; // closed: not reachable with the keyboard or screen readers

  const sheet = {
    id,
    isOpen: false,

    open() {
      if (sheet.isOpen) return;
      const other = sheets.find((s) => s.isOpen);
      if (other) other.finishClose();
      sheet.isOpen = true;
      element.inert = false;
      element.classList.add("open");
      // One history step for whichever panel is open: replace the other's
      if (history.state?.astereonSheet) history.replaceState({ astereonSheet: id }, "");
      else history.pushState({ astereonSheet: id }, "");
    },

    /** Closes the panel by going back in history; popstate finishes the job. */
    close() {
      if (!sheet.isOpen) return;
      if (history.state?.astereonSheet === id) history.back();
      else sheet.finishClose();
    },

    finishClose() {
      sheet.isOpen = false;
      element.inert = true;
      element.classList.remove("open");
      element.style.transform = "";
      onClose();
    },
  };
  sheets.push(sheet);

  element.addEventListener("click", (event) => {
    if (event.target.closest("[data-action='close']")) sheet.close();
  });
  attachHandleDrag(element, () => sheet.close());

  return {
    open: () => sheet.open(),
    close: () => sheet.close(),
    get isOpen() {
      return sheet.isOpen;
    },
  };
}

/**
 * Closes whatever panel is open, and resolves once its step in the history
 * is gone (step 44: pointing the phone adds its own step after it).
 *
 * @returns {Promise<void>}
 */
export function closeOpenSheet() {
  const open = sheets.find((sheet) => sheet.isOpen);
  if (!open) return Promise.resolve();
  if (history.state?.astereonSheet !== open.id) {
    open.finishClose();
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    // The listener at the top of this file closes the panel first
    window.addEventListener("popstate", () => resolve(), { once: true });
    history.back();
  });
}

/** Dragging the handle moves the panel down; far enough closes it. */
function attachHandleDrag(element, close) {
  let startY = null;

  element.addEventListener("pointerdown", (event) => {
    if (!event.target.closest(".card-handle")) return;
    startY = event.clientY;
    event.target.setPointerCapture(event.pointerId);
    element.classList.add("dragging"); // no animation while following the finger
  });
  element.addEventListener("pointermove", (event) => {
    if (startY === null) return;
    element.style.transform = `translateY(${Math.max(0, event.clientY - startY)}px)`;
  });
  const end = (event) => {
    if (startY === null) return;
    const dy = event.clientY - startY;
    startY = null;
    element.classList.remove("dragging");
    element.style.transform = "";
    if (dy > DRAG_CLOSE_PX) close();
  };
  element.addEventListener("pointerup", end);
  element.addEventListener("pointercancel", end);
}
