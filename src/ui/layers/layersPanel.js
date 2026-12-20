/**
 * The layers button and panel.
 *
 * Everything fits in one phone screen:
 *
 * - The modes, in the title's row (the title "Capas" stays for screen
 *   readers): Simple, Observar or Aprender, three buttons that show a set
 *   of layers at once (none is lit when the layers were chosen by hand).
 *   In the header they add no row to the panel.
 * - "En el cielo": a grid of buttons with an icon, one per kind of object.
 * - "Para aprender": the celestial equator, the
 *   ecliptic, the meridian and the altitude and azimuth grid, four
 *   buttons in one row.
 * - "Vista": the landscape, the sky's color, the city's sky and
 *   the red night mode, four buttons in one row like "Para aprender".
 *   A button is lit (violet) when it is on. The line under the grid shows
 *   the description of the last one tapped, so nothing is lost from the
 *   old list.
 * - "Desde dónde mirás": one choice of four, Parque Rodó, Pocitos, Mirador or
 *   "Mi ubicación" (the GPS), instead of two pairs of buttons (landscape
 *   and place), which looked alike. Under it, where that is, or the
 *   coordinates with an "Actualizar" button.
 * - "Idioma": Español | English, each name in its own language, so it can
 *   be found whatever language the app is in. Choosing one reloads the page.
 * - At the bottom, small: the credits and, when the browser can install
 *   the app, an "Instalar app" button.
 *
 * On phones the panel slides up from the bottom, like the object card;
 * on computers it opens below the button.
 */

import { LAYER_GROUPS, MODE_IDS, modeOf, withMode } from "./layers.js";
import { WHERE_IDS, chosenWhere, hasLandscape, whereLine } from "../placeChoice.js";
import { createSheet } from "../sheet.js";

const svg = (paths, size = 22) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;

const LAYERS_ICON =
  '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 13l9 5 9-5"/></svg>';
const INSTALL_ICON = svg('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>', 18);
const CLOSE_ICON =
  '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

/** One line icon per button, in the style of the other buttons. */
const ICONS = {
  names: svg(
    '<path d="M4 18l5-12 5 12M5.8 14h6.4M16 10.5c.6-.7 1.5-1 2.5-1 1.6 0 2.5 1 2.5 2.4V18m0-4.2c-.8-.4-1.7-.6-2.6-.6-1.6 0-2.9.8-2.9 2.3 0 1.4 1.1 2.3 2.5 2.3 1.4 0 2.6-.8 3-2"/>',
  ),
  planets: svg(
    '<circle cx="12" cy="12" r="5"/><path d="M5.5 15.5C2.8 17.6 1.8 19.4 2.5 20.2c1.2 1.3 6.6-1.3 12-6.2s8.6-10 7.4-11.2c-.7-.8-2.6-.1-5 1.6"/>',
  ),
  stars: svg(
    '<path d="M12 3l1.8 5.6L19.5 10l-5.7 1.4L12 17l-1.8-5.6L4.5 10l5.7-1.4z"/><path d="M19 16l.7 1.8 1.8.7-1.8.7L19 21l-.7-1.8-1.8-.7 1.8-.7z"/>',
  ),
  // A curved band with a few dots of dust
  milkyWay: svg(
    '<path d="M2 17c5 0 8-3 10-6s5-6 10-6"/><path d="M2 21c6 0 9.5-3.5 11.5-7S17 9 22 9"/><circle cx="7" cy="17.4" r=".9"/><circle cx="12.6" cy="13.2" r=".9"/><circle cx="17.6" cy="8.6" r=".9"/>',
  ),
  constellations: svg(
    '<path d="M4 18l6-5 4 3 6-10"/><circle cx="4" cy="18" r="1.6"/><circle cx="10" cy="13" r="1.6"/><circle cx="14" cy="16" r="1.6"/><circle cx="20" cy="6" r="1.6"/>',
  ),
  deepsky: svg(
    '<ellipse cx="12" cy="12" rx="9" ry="4.5" transform="rotate(-25 12 12)"/><ellipse cx="12" cy="12" rx="4" ry="2" transform="rotate(-25 12 12)"/>',
  ),
  satellites: svg(
    '<rect x="9" y="9" width="6" height="6" rx="1" transform="rotate(45 12 12)"/><path d="M3 9l4-4 3 3-4 4zM21 15l-4 4-3-3 4-4z"/>',
  ),
  // A globe with its equator; the Sun on a tilted path; an arc over
  // the horizon through the zenith; circles and lines of the grid
  equator: svg('<circle cx="12" cy="12" r="8.5"/><path d="M2 12h20"/><path d="M12 3.5v2M12 18.5v2"/>'),
  ecliptic: svg(
    '<path d="M2.5 18.5L21.5 5.5"/><circle cx="12" cy="12" r="3.2"/><circle cx="5.5" cy="16.4" r="1"/><circle cx="18.5" cy="7.6" r="1"/>',
  ),
  meridian: svg('<path d="M2 19h20M4 19a8 8 0 0116 0"/><circle cx="12" cy="11" r="1.6"/>'),
  altAzGrid: svg(
    '<path d="M2 19h20M5 19a7 7 0 0114 0M8.5 19a3.5 3.5 0 017 0M12 8v11M6.5 12.5L9.6 16M17.5 12.5L14.4 16"/>',
  ),
  landscape: svg('<path d="M2 20h20M4 20v-6h4v6M10 20V7h5v13M17 20v-9h3v9"/>'),
  skyColor: svg('<path d="M3 18h18M7 18a5 5 0 0110 0M12 5v3M5.6 8.6l2 2M18.4 8.6l-2 2M3 13.5h2M19 13.5h2"/>'),
  // Buildings under the glow of their lights
  city: svg(
    '<path d="M2 21h20M5 21v-6h4v6M10 21v-9h4v9M15 21v-5h4v5"/><path d="M4 9.5a10 10 0 0116 0M7 6.5a7.5 7.5 0 0110 0" stroke-dasharray="1.6 2.2"/>',
  ),
  night: svg(
    '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  ),
};

/**
 * @param {object} elements
 * @param {HTMLButtonElement} elements.button the button that opens the panel
 * @param {HTMLElement} elements.panel empty container for the panel
 * @param {object} options
 * @param {object} options.texts from i18n
 * @param {() => object} options.getLayers the layers shown now
 * @param {(layers: object) => void} options.onChange a layer button was tapped
 * @param {() => string} options.getLandscape the landscape chosen now ("fing", "pocitos" or "mirador")
 * @param {(id: string) => void} options.onLandscapeChange another landscape was chosen
 * @param {ReturnType<import("./install.js").createInstaller>} [options.installer] installing the app
 * @param {() => boolean} options.getNight whether night mode is on
 * @param {(on: boolean) => void} options.onNightChange the night mode button was tapped
 * @param {() => {location: object, status: null | "searching" | string}} options.getPlace
 *   where the sky is computed from now (src/ui/placeChoice.js), and what the GPS is doing:
 *   searching, an error reason (texts.layers.place.errors) or nothing
 * @param {(id: "montevideo" | "gps") => void} options.onPlaceChoose Montevideo or the GPS was chosen
 * @param {() => void} options.onPlaceRefresh "Actualizar" was tapped (ask the GPS again)
 * @param {() => {limitMag: number, bortle: number} | null} [options.getCitySky] the city's sky at
 *   the place, for its button's description; null until the map loads
 * @param {readonly string[]} [options.languages] the app's languages ("es", "en"), for the language row
 * @param {(lang: string) => void} [options.onLanguageChange] another language was chosen
 * @returns {{close: () => void, refresh: () => void, readonly isOpen: boolean}}
 */
export function createLayersPanel(
  { button, panel },
  {
    texts,
    getLayers,
    onChange,
    getLandscape,
    onLandscapeChange,
    installer,
    getNight,
    onNightChange,
    getPlace,
    onPlaceChoose,
    onPlaceRefresh,
    getCitySky = () => null,
    languages = [],
    onLanguageChange,
  },
) {
  const t = texts.layers;
  button.innerHTML = `${LAYERS_ICON}<span class="fab-label">${t.button}</span>`;
  button.setAttribute("aria-label", t.button);
  button.setAttribute("aria-haspopup", "dialog");
  panel.setAttribute("aria-labelledby", "layers-title");

  const sheet = createSheet(panel, {
    id: "layers",
    onClose: () => button.setAttribute("aria-expanded", "false"),
  });

  /** The button tapped last ("night" or a layer id), for the line under the grid. */
  let tipFor = null;

  /** Name and description of a button. Far from Montevideo the landscape is a flat ground. */
  const item = (id) => {
    if (id === "night") return t.night;
    if (id.startsWith("mode:")) return t.modes[id.slice(5)];
    if (id === "landscape" && !hasLandscape(getPlace().location))
      return { ...t.items.landscape, description: t.flatGround };
    // What the city's lights leave at this place
    const city = id === "city" ? getCitySky() : null;
    if (city) return { ...t.items.city, description: `${t.items.city.description} ${t.cityHere(city)}` };
    return t.items[id];
  };
  const isOn = (id) =>
    id === "night" ? getNight() : id.startsWith("mode:") ? modeOf(getLayers()) === id.slice(5) : getLayers()[id];

  const tile = (id) => {
    const attribute = id === "night" ? 'data-setting="night"' : `data-layer="${id}"`;
    return `<button class="layer-tile" type="button" role="switch" aria-checked="${isOn(id)}" ${attribute}>${ICONS[id]}<span>${item(id).name}</span></button>`;
  };

  const group = (key, ids) => `
    <h3 class="layers-group" id="layers-group-${key}">${t.groups[key]}</h3>
    <div class="layer-tiles layer-tiles-${key}" role="group" aria-labelledby="layers-group-${key}">${ids.map(tile).join("")}</div>`;

  const tip = () => {
    if (!tipFor) return t.tipHint;
    const { name, description } = item(tipFor);
    if (tipFor.startsWith("mode:")) return `<b>${name}:</b> ${description}`;
    return `<b>${t.tipName(name, isOn(tipFor))}</b> ${description}`;
  };

  /** "Modo": Simple, Observar or Aprender; none lit when the layers were chosen by hand. */
  const modes = () => {
    const current = modeOf(getLayers());
    const buttons = MODE_IDS.map(
      (id) =>
        `<button class="place-option" type="button" role="radio" aria-checked="${id === current}" data-mode="${id}">${t.modes[id].name}</button>`,
    ).join("");
    return `<div class="place-choice mode-choice" role="radiogroup" aria-label="${t.groups.mode}">${buttons}</div>`;
  };

  /** "Desde dónde mirás": four buttons and the line under them. */
  const where = () => {
    const { location, status } = getPlace();
    const landscapeId = getLandscape();
    const chosen = chosenWhere(location, landscapeId);
    const buttons = WHERE_IDS.map(
      (id) =>
        `<button class="place-option" type="button" role="radio" aria-checked="${id === chosen}" data-where="${id}">${t.place.options[id]}</button>`,
    ).join("");
    const line = whereLine(texts, { location, status, landscapeId });
    const refresh = line.refresh
      ? ` <button class="place-refresh" type="button" data-action="refresh-place" aria-label="${t.place.refreshLabel}">${t.place.refresh}</button>`
      : "";
    return `
      <h3 class="layers-group" id="layers-group-where">${t.groups.where}</h3>
      <div class="place-choice where-choice" role="radiogroup" aria-labelledby="layers-group-where">${buttons}</div>
      <p class="place-status${line.error ? " place-error" : ""}" aria-live="polite">${line.text}${refresh}</p>`;
  };

  /** "Idioma": one button per language, each name in its own language. */
  const language = () => {
    if (languages.length < 2) return "";
    const buttons = languages
      .map(
        (id) =>
          `<button class="place-option" type="button" role="radio" aria-checked="${id === texts.lang}" lang="${id}" data-lang="${id}">${t.languages[id]}</button>`,
      )
      .join("");
    return `
      <h3 class="layers-group" id="layers-group-language">${t.groups.language}</h3>
      <div class="place-choice" role="radiogroup" aria-labelledby="layers-group-language">${buttons}</div>`;
  };

  /** The Mirador's terrain is credited while it is the landscape on the horizon. */
  const miradorShown = () => getLandscape() === "mirador" && hasLandscape(getPlace().location);

  const footer = () => {
    const install = installer?.available
      ? `<button class="install-button" type="button" data-action="install" aria-label="${t.install.label}" title="${t.install.label}">${INSTALL_ICON}${t.install.button}</button>`
      : "";
    return `
      <div class="layers-foot">
        <p class="layers-credits">
          <a href="${t.allCreditsUrl}" target="_blank" rel="noopener">${t.allCredits}</a>
          <a href="${t.landscapeCreditUrl}" target="_blank" rel="noopener">${t.landscapeCredit}</a>
          ${miradorShown() ? `<a href="${t.terrainCreditUrl}" target="_blank" rel="noopener">${t.terrainCredit}</a>` : ""}
        </p>
        ${install}
      </div>`;
  };

  function render() {
    panel.innerHTML = `
      <div class="card-handle" aria-hidden="true"><span></span></div>
      <header class="card-header">
        <div class="card-titles"><h2 id="layers-title">${t.title}</h2></div>
        ${modes()}
        <button class="card-close" type="button" data-action="close" aria-label="${texts.card.close}">${CLOSE_ICON}</button>
      </header>
      <div class="card-body layer-list">
        ${group("sky", LAYER_GROUPS.sky)}
        ${group("learn", LAYER_GROUPS.learn)}
        ${group("view", [...LAYER_GROUPS.view, "night"])}
        <p class="layers-tip" aria-live="polite">${tip()}</p>
        ${where()}
        ${language()}
        ${footer()}
      </div>`;
  }

  /** Draws the panel again keeping the keyboard on the same button. */
  function rerender(selector) {
    render();
    if (selector) panel.querySelector(selector)?.focus();
  }

  button.addEventListener("click", () => {
    if (sheet.isOpen) {
      sheet.close();
      return;
    }
    tipFor = null;
    render();
    sheet.open();
    button.setAttribute("aria-expanded", "true");
  });

  // The install offer can arrive or go away while the panel is open
  installer?.onChange(() => {
    if (sheet.isOpen) render();
  });

  panel.addEventListener("click", (event) => {
    if (event.target.closest('[data-action="install"]')) {
      installer.install();
      return;
    }
    if (event.target.closest('[data-action="refresh-place"]')) {
      onPlaceRefresh();
      return;
    }
    const lang = event.target.closest("[data-lang]")?.dataset.lang;
    if (lang) {
      if (lang !== texts.lang) onLanguageChange?.(lang);
      return;
    }
    const mode = event.target.closest("[data-mode]")?.dataset.mode;
    if (mode) {
      onChange(withMode(getLayers(), mode));
      tipFor = `mode:${mode}`;
      rerender(`[data-mode="${mode}"]`);
      return;
    }
    const where = event.target.closest("[data-where]")?.dataset.where;
    if (where) {
      if (where === "gps") onPlaceChoose("gps");
      else {
        // Parque Rodó, Pocitos and the Mirador are Montevideo, with that landscape
        onPlaceChoose("montevideo");
        if (where !== getLandscape()) onLandscapeChange(where);
      }
      rerender(`[data-where="${where}"]`);
      return;
    }
    const target = event.target.closest("[data-layer], [data-setting]");
    if (!target) return;
    if (target.dataset.layer) {
      const id = target.dataset.layer;
      onChange({ ...getLayers(), [id]: !getLayers()[id] });
      tipFor = id;
      rerender(`[data-layer="${id}"]`);
    } else {
      onNightChange(!getNight());
      tipFor = "night";
      rerender('[data-setting="night"]');
    }
  });

  return {
    close: sheet.close,
    /** Draws the panel again if it is open (for example, the GPS answered). */
    refresh() {
      if (!sheet.isOpen) return;
      const focused = document.activeElement?.closest?.("[data-where]")?.dataset.where;
      rerender(focused && `[data-where="${focused}"]`);
    },
    get isOpen() {
      return sheet.isOpen;
    },
  };
}
