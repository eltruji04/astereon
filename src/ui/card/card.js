/**
 * The object card: a panel over the sky with the facts from cardInfo.js.
 * On phones it slides up
 * from the bottom; on computers it is a card at the top right.
 * Opening, closing and the back button are handled by sheet.js; tapping
 * empty sky also closes it (src/main.js calls close()).
 */

import { starColor } from "../../render/starStyle.js";
import { satelliteIconSvg } from "./satelliteIcon.js";
import { createSheet } from "../sheet.js";

/**
 * @param {HTMLElement} element empty container for the card
 * @param {object} options
 * @param {object} options.texts from i18n
 * @param {object} options.style SKY_STYLE, for the icon colors
 * @param {() => void} options.onClose called once the card has closed
 * @param {() => void} [options.onPath] the "see its path tonight" button was pressed
 * @returns {{show: (info: ReturnType<import("./cardInfo.js").cardInfo>, content?: object | null) => void,
 *   close: () => void, readonly isOpen: boolean}}
 */
export function createCard(element, { texts, style, onClose, onPath }) {
  element.setAttribute("aria-labelledby", "card-title");
  const sheet = createSheet(element, { id: "card", onClose });
  element.addEventListener("click", (event) => {
    if (event.target.closest("[data-action='path']")) onPath?.();
  });

  /**
   * Shows the card, or updates it if already open.
   * @param {object} info computed facts, from cardInfo()
   * @param {object | null} [content] photo, text and links from cards.json, if the object has them
   * @param {{pathShown?: boolean}} [state] whether its path is on the sky
   */
  function show(info, content = null, { pathShown = false } = {}) {
    // Keep the reading position when the facts refresh every minute
    const scrollTop = element.querySelector(".card-body")?.scrollTop ?? 0;
    element.innerHTML = template(info, content, texts, style, pathShown);
    // Without internet, a photo never seen before cannot load (only the
    // photos already opened are kept offline): the card goes on without it
    element.querySelector(".card-photo img")?.addEventListener("error", (event) => {
      event.target.closest(".card-photo").hidden = true;
    });
    if (sheet.isOpen) element.querySelector(".card-body").scrollTop = scrollTop;
    else sheet.open();
  }

  return {
    show,
    close: sheet.close,
    get isOpen() {
      return sheet.isOpen;
    },
  };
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

/** The outline of a deep-sky object, like on the sky (src/render/deepsky.js). */
function deepSkyIconSvg(type, color) {
  const stroke = `fill="none" stroke="${color}" stroke-width="2"`;
  const shapes = {
    galaxy: `<ellipse cx="28" cy="20" rx="21" ry="9" transform="rotate(-20 28 20)" ${stroke}/>`,
    globular: `<circle cx="28" cy="20" r="14" ${stroke}/><path d="M14 20h28M28 6v28" ${stroke}/>`,
    open: `<circle cx="28" cy="20" r="14" ${stroke} stroke-dasharray="4 3.5"/>`,
    nebula: `<rect x="12" y="7" width="32" height="26" rx="7" ${stroke}/>`,
  };
  return `<svg viewBox="0 0 56 40" aria-hidden="true">${shapes[type]}</svg>`;
}

/** A small picture of the object: Saturn with its rings, a glowing dot for stars and the rest. */
function iconSvg(icon, style) {
  if (icon.kind === "deepsky") return deepSkyIconSvg(icon.type, style.deepSky.color);
  if (icon.kind === "satellite") return satelliteIconSvg(icon.id, icon.lit, style.satellites);
  if (icon.kind === "body" && icon.id === "Saturn") {
    const color = style.bodies.colors.Saturn;
    return `<svg viewBox="0 0 56 40" aria-hidden="true"><ellipse cx="28" cy="20" rx="25" ry="7" fill="none" stroke="${color}" stroke-width="2.5" opacity=".8"/><circle cx="28" cy="20" r="11" fill="${color}"/><path d="M3 20a25 7 0 0 0 50 0" fill="none" stroke="${color}" stroke-width="2.5"/></svg>`;
  }
  const color =
    icon.kind === "star"
      ? (style.star.color ?? starColor(icon.colorIndex, style.star.saturation))
      : icon.kind === "moon"
        ? style.bodies.moons.color
        : style.bodies.colors[icon.id];
  const radius = icon.kind === "body" && (icon.id === "Sun" || icon.id === "Moon") ? 11 : icon.kind === "moon" ? 4 : 6;
  return `<svg viewBox="0 0 56 40" aria-hidden="true"><circle cx="28" cy="20" r="17" fill="${color}" opacity=".16"/><circle cx="28" cy="20" r="${radius}" fill="${color}"/></svg>`;
}

const EXTERNAL_ICON =
  '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/**
 * Photo with its credit and license, linked to where it comes from. A photo
 * shown whole ("contain") does not fill the frame. The Sun, the Moon, the
 * planets and Jupiter's moons are pictured on black space and stay on black;
 * behind a star's or a galaxy's photo (with a sky of its own) goes the same
 * picture, blurred and darker, instead of black bands at its sides (the same
 * file, so nothing more is downloaded).
 *
 * @param {object} image from cards.json
 * @param {object} texts
 * @param {boolean} blurredFill whether the object's photo has a sky of its own
 */
function photoHtml(image, texts, blurredFill) {
  const t = texts.card;
  const license = t.licenses[image.license] ?? image.license;
  const contain = image.fit === "contain";
  const fill = contain && blurredFill;
  const src = `${import.meta.env.BASE_URL}${escapeHtml(image.file)}`;
  return `
    <figure class="card-photo card-photo-${contain ? "contain" : "cover"}">
      <div class="card-photo-frame">
        <img src="${src}" alt="${escapeHtml(texts.pick(image.alt))}"
          width="${image.width}" height="${image.height}" decoding="async" />
        ${fill ? `<img class="card-photo-fill" src="${src}" alt="" aria-hidden="true" decoding="async" />` : ""}
      </div>
      <figcaption>
        <a href="${escapeHtml(image.sourceUrl)}" target="_blank" rel="noopener">${escapeHtml(t.photoCredit(texts.textOf(image.credit), license))}</a>
      </figcaption>
    </figure>`;
}

/** "Learn more": one button per link, opening in a new tab. */
function linksHtml(links, texts) {
  const items = links
    .map(
      (link) =>
        `<li><a class="card-link" href="${escapeHtml(texts.textOf(link.url))}" target="_blank" rel="noopener">` +
        `<span>${escapeHtml(texts.pick(link.label))}</span>${EXTERNAL_ICON}` +
        `<span class="visually-hidden"> ${escapeHtml(texts.card.newTab)}</span></a></li>`,
    )
    .join("");
  return `<h3>${escapeHtml(texts.card.learnMore)}</h3><ul class="card-links">${items}</ul>`;
}

/** A satellite's next visible passes: one line per pass, under its day. */
function passesHtml({ title, items, empty, note }) {
  const list = items
    .map(({ day, text }) => `<div class="card-fact"><dt>${escapeHtml(day)}</dt><dd>${escapeHtml(text)}</dd></div>`)
    .join("");
  return `
      <h3>${escapeHtml(title)}</h3>
      ${empty ? `<p class="card-text">${escapeHtml(empty)}</p>` : `<dl class="card-facts card-passes">${list}</dl>`}
      <p class="card-note">${escapeHtml(note)}</p>`;
}

const PATH_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M3 18c4-9 14-9 18 0" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="7" cy="12.5" r="1.6" fill="currentColor"/><circle cx="12" cy="10.2" r="1.6" fill="currentColor"/><circle cx="17" cy="12.5" r="1.6" fill="currentColor"/></svg>';

/** Shows or hides the object's path for tonight on the sky. */
function pathButtonHtml(texts, pathShown) {
  const label = pathShown ? texts.card.path.hide : texts.card.path.show;
  return `<button class="card-path${pathShown ? " is-on" : ""}" type="button" data-action="path" aria-pressed="${pathShown}">${PATH_ICON}<span>${escapeHtml(label)}</span></button>`;
}

function template(info, content, texts, style, pathShown) {
  const facts = info.facts
    .map(
      ({ label, value }) => `<div class="card-fact"><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`,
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
      ${content?.image ? photoHtml(content.image, texts, info.icon.kind === "star" || info.icon.kind === "deepsky") : ""}
      ${content?.summary ? `<p class="card-summary">${escapeHtml(texts.pick(content.summary))}</p>` : ""}
      <dl class="card-facts">${facts}</dl>
      <h3>${escapeHtml(texts.card.howToTitle)}</h3>
      <p class="card-text">${info.howTo.map(escapeHtml).join(" ")}</p>
      ${info.path ? pathButtonHtml(texts, pathShown) : ""}
      ${(info.sections ?? []).map(({ title, text }) => `<h3>${escapeHtml(title)}</h3><p class="card-text">${escapeHtml(text)}</p>`).join("")}
      ${content?.curious ? `<h3>${escapeHtml(texts.card.curiousTitle)}</h3><p class="card-text">${escapeHtml(texts.pick(content.curious))}</p>` : ""}
      ${info.passes ? passesHtml(info.passes) : ""}
      ${content?.links?.length ? linksHtml(content.links, texts) : ""}
    </div>`;
}
