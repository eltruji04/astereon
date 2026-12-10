/**
 * The object card: a panel over the sky with the facts from cardInfo.js.
 * Design "A" chosen in step 16 (like the sketch): on phones it slides up
 * from the bottom; on computers it is a card at the top right.
 *
 * Ways to close it, as the project doc asks:
 * - the × button, or the Escape key
 * - dragging the handle down (phones)
 * - tapping empty sky (src/main.js calls close())
 * - the browser's back button, or Android's back gesture: opening the card
 *   adds a step to the browser history, so "back" closes the card instead
 *   of leaving the app.
 */

import { starColor } from "../render/starStyle.js";

/** How far (CSS px) the handle must be dragged down to close the card. */
const DRAG_CLOSE_PX = 80;

/**
 * @param {HTMLElement} element empty container for the card
 * @param {object} options
 * @param {object} options.texts from i18n
 * @param {object} options.style SKY_STYLE, for the icon colors
 * @param {() => void} options.onClose called once the card has closed
 * @returns {{show: (info: ReturnType<import("./cardInfo.js").cardInfo>) => void,
 *   close: () => void, readonly isOpen: boolean}}
 */
export function createCard(element, { texts, style, onClose }) {
  let open = false;

  element.setAttribute("role", "dialog");
  element.setAttribute("aria-labelledby", "card-title");
  element.inert = true; // closed: not reachable with the keyboard or screen readers

  /** Shows the card with this content, or updates it if already open. */
  function show(info) {
    element.innerHTML = template(info, texts, style);
    if (open) return;
    open = true;
    element.inert = false;
    element.classList.add("open");
    history.pushState({ astereonCard: true }, "");
  }

  /** Closes the card (going back in history, which finishes the job). */
  function close() {
    if (!open) return;
    if (history.state?.astereonCard) history.back();
    else finishClose();
  }

  function finishClose() {
    open = false;
    element.inert = true;
    element.classList.remove("open");
    element.style.transform = "";
    onClose();
  }

  window.addEventListener("popstate", () => {
    if (open) finishClose();
  });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Escape") close();
  });
  element.addEventListener("click", (event) => {
    if (event.target.closest("[data-action='close']")) close();
  });
  attachHandleDrag(element, close);

  return {
    show,
    close,
    get isOpen() {
      return open;
    },
  };
}

/** Dragging the handle moves the card down; far enough closes it. */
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

/** Text from data files goes through this before entering the page. */
function escapeHtml(text) {
  return String(text).replace(
    /[&<>"']/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char],
  );
}

const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

/** A small picture of the object: Saturn with its rings, a glowing dot for the rest. */
function iconSvg(icon, style) {
  if (icon.kind === "body" && icon.id === "Saturn") {
    const color = style.bodies.colors.Saturn;
    return `<svg viewBox="0 0 56 40" aria-hidden="true"><ellipse cx="28" cy="20" rx="25" ry="7" fill="none" stroke="${color}" stroke-width="2.5" opacity=".8"/><circle cx="28" cy="20" r="11" fill="${color}"/><path d="M3 20a25 7 0 0 0 50 0" fill="none" stroke="${color}" stroke-width="2.5"/></svg>`;
  }
  const color =
    icon.kind === "star"
      ? starColor(icon.colorIndex, style.star.saturation)
      : style.bodies.colors[icon.id];
  const radius = icon.kind === "body" && (icon.id === "Sun" || icon.id === "Moon") ? 11 : 6;
  return `<svg viewBox="0 0 56 40" aria-hidden="true"><circle cx="28" cy="20" r="17" fill="${color}" opacity=".16"/><circle cx="28" cy="20" r="${radius}" fill="${color}"/></svg>`;
}

function template(info, texts, style) {
  const facts = info.facts
    .map(
      ({ label, value }) =>
        `<div class="card-fact"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`,
    )
    .join("");
  return `
    <div class="card-handle" aria-hidden="true"><span></span></div>
    <header class="card-header">
      <span class="card-icon">${iconSvg(info.icon, style)}</span>
      <div class="card-titles">
        <h2 id="card-title">${escapeHtml(info.title)}</h2>
        <p class="card-subtitle">${escapeHtml(info.subtitle)}</p>
      </div>
      <button class="card-close" type="button" data-action="close" aria-label="${escapeHtml(texts.card.close)}">${CLOSE_ICON}</button>
    </header>
    <div class="card-body">
      <dl class="card-facts">${facts}</dl>
      <h3>${escapeHtml(texts.card.howToTitle)}</h3>
      <p class="card-text">${info.howTo.map(escapeHtml).join(" ")}</p>
    </div>`;
}
