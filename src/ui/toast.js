/**
 * A short message at the bottom, over the sky, that goes away by itself:
 * "Saturno está bajo el horizonte", after the search flies to an object
 * the landscape hides. It can carry one button (like "Ver ficha").
 */

const SHOW_FOR_MS = 7000;
const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

/**
 * @param {HTMLElement} element empty container
 * @param {object} options
 * @param {string} options.closeLabel for screen readers
 * @param {() => number} options.coveredBottom CSS pixels covered at the bottom (the time control)
 * @returns {{show: (text: string, action?: {label: string, run: () => void}) => void, hide: () => void}}
 */
export function createToast(element, { closeLabel, coveredBottom }) {
  element.setAttribute("role", "status");
  element.setAttribute("aria-live", "polite");
  let timer = null;
  let action = null;

  function hide() {
    clearTimeout(timer);
    element.classList.remove("open");
    element.hidden = true;
    action = null;
  }

  function show(text, newAction = null) {
    clearTimeout(timer);
    action = newAction;
    const span = document.createElement("span");
    span.className = "toast-text";
    span.textContent = text;
    element.replaceChildren(span);
    if (action) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "toast-action";
      button.dataset.action = "run";
      button.textContent = action.label;
      element.append(button);
    }
    element.insertAdjacentHTML(
      "beforeend",
      `<button class="toast-close" type="button" data-action="close" aria-label="${closeLabel}">${CLOSE_ICON}</button>`,
    );
    element.style.bottom = `${coveredBottom() + 12}px`;
    element.hidden = false;
    requestAnimationFrame(() => element.classList.add("open"));
    timer = setTimeout(hide, SHOW_FOR_MS);
  }

  element.addEventListener("click", (event) => {
    const what = event.target.closest("[data-action]")?.dataset.action;
    if (what === "run" && action) {
      const { run } = action;
      hide();
      run();
    } else if (what === "close") {
      hide();
    }
  });

  hide();
  return { show, hide };
}
