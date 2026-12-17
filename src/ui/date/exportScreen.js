/**
 * The sky of a special date (step 45): the screen to choose a picture.
 * The three are made at once (Santiago's request); the chosen one is shown
 * big, with the three as small buttons below, and "Descargar" and
 * "Compartir" (the phone's share sheet: WhatsApp, Instagram...; only where
 * the browser can share files). A full screen like "Esta noche", that
 * closes like every panel (sheet.js).
 */

import { createSheet } from "../sheet.js";

const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

/**
 * @param {HTMLElement} element empty container for the screen
 * @param {object} options
 * @param {object} options.texts from i18n
 * @returns {{open: (job: {title: string, make: () => Promise<object>}) => void, close: () => void, readonly isOpen: boolean}}
 *   make resolves to {images: Array<{id, blob, fileName}>, shareText, credit: string | null}
 */
export function createExportScreen(element, { texts }) {
  const t = texts.exportImage;
  element.setAttribute("aria-modal", "true");
  element.setAttribute("aria-labelledby", "export-title");
  let result = null; // {images: [{id, blob, fileName, url}], shareText, credit}
  let chosen = 0;
  let job = 0; // a newer "open" makes an older one's pictures useless

  const sheet = createSheet(element, { id: "export", onClose: forget });

  function forget() {
    for (const image of result?.images ?? []) URL.revokeObjectURL(image.url);
    result = null;
    job += 1;
  }

  const canShare = (image) => {
    try {
      const file = new File([image.blob], image.fileName, { type: "image/jpeg" });
      return Boolean(navigator.canShare?.({ files: [file] }));
    } catch {
      return false;
    }
  };

  function render(title) {
    const head = `
      <button class="export-close card-close" type="button" data-action="close" aria-label="${t.close}">${CLOSE_ICON}</button>
      <p class="tonight-kicker" id="export-title">${title}</p>`;
    if (!result) {
      element.innerHTML = `<div class="export-inner">${head}<p class="export-making" role="status">${t.making}</p></div>`;
      return;
    }
    const image = result.images[chosen];
    const thumbs = result.images
      .map(
        (im, i) => `<button class="export-thumb${i === chosen ? " is-on" : ""}" type="button" role="radio"
          aria-checked="${i === chosen}" data-index="${i}"><img src="${im.url}" alt=""><span>${t.formats[im.id]}</span></button>`,
      )
      .join("");
    element.innerHTML = `<div class="export-inner">${head}
      <div class="export-preview"><img src="${image.url}" alt="${t.formats[image.id]}"></div>
      <p class="export-hint">${t.formats[image.id]} · ${t.formatHints[image.id]}</p>
      <div class="export-thumbs" role="radiogroup" aria-label="${t.choose}">${thumbs}</div>
      <div class="export-actions">
        <a class="export-button export-download" href="${image.url}" download="${image.fileName}">${t.download}</a>
        ${canShare(image) ? `<button class="export-button export-share" type="button" data-action="share">${t.share}</button>` : ""}
      </div>
      ${result.credit ? `<p class="export-credit">${result.credit}</p>` : ""}
    </div>`;
  }

  async function share() {
    const image = result.images[chosen];
    const file = new File([image.blob], image.fileName, { type: "image/jpeg" });
    try {
      await navigator.share({ files: [file], text: result.shareText });
    } catch {
      // Cancelled, or the share sheet failed: "Descargar" is still there
    }
  }

  let currentTitle = "";
  element.addEventListener("click", (event) => {
    const thumb = event.target.closest("[data-index]");
    if (thumb) {
      chosen = Number(thumb.dataset.index);
      render(currentTitle);
      element.querySelector(`[data-index="${chosen}"]`)?.focus({ preventScroll: true });
    } else if (event.target.closest("[data-action='share']")) {
      share();
    }
  });

  return {
    open({ title, make }) {
      forget();
      const mine = job;
      chosen = 0;
      currentTitle = title;
      render(title);
      sheet.open();
      element.querySelector(".export-close").focus({ preventScroll: true });
      make().then((made) => {
        if (mine !== job || !sheet.isOpen) return;
        result = { ...made, images: made.images.map((image) => ({ ...image, url: URL.createObjectURL(image.blob) })) };
        render(title);
      });
    },
    close: sheet.close,
    get isOpen() {
      return sheet.isOpen;
    },
  };
}
