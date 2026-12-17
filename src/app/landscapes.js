/**
 * The 3D landscapes (Parque Rodó and Pocitos). Each one is downloaded the
 * first time it is chosen, and its 360° panorama is drawn once per color
 * style and amount of daylight, the first time it is needed. The sky never
 * waits for them.
 */
import { buildPanorama, panoramaLayout, sceneItems, skylineOf } from "../render/landscape3d.js";
import { mixLandscape } from "../render/skyColor.js";
import { SKY_STYLE } from "../render/theme.js";
import { loadLandscape } from "../services/landscape.js";
import { hasLandscape } from "../ui/placeChoice.js";

/**
 * @param {object} place the observing place (far from Montevideo there is only flat ground)
 * @param {() => void} onLoaded called when a landscape has arrived, to draw it
 */
export function createLandscapes(place, onLoaded) {
  // id -> null while loading, then { scene, items, skyline, layout, panoramas: Map(style -> Map(daylight -> strip)) }
  const landscapes = new Map();

  return {
    /** Starts downloading a landscape, if it is not here yet. */
    prepare(id) {
      if (landscapes.has(id) || !hasLandscape(place)) return;
      landscapes.set(id, null);
      loadLandscape(id).then((scene) => {
        const items = sceneItems(scene, SKY_STYLE.landscape.lightFromAzDeg);
        const skyline = skylineOf(items);
        landscapes.set(id, { scene, items, skyline, layout: panoramaLayout(skyline), panoramas: new Map() });
        onLoaded();
      });
    },

    /**
     * A landscape for a color style and amount of daylight, ready to draw,
     * or null while it loads (or far from Montevideo).
     *
     * @param {number} day from landscapeDaylight(): 0 at night, 1 by day
     */
    current(id, style, day) {
      if (!hasLandscape(place)) return null;
      const landscape = landscapes.get(id);
      if (!landscape) return null;
      const { scene, items, skyline, layout, panoramas } = landscape;
      if (!panoramas.has(style)) panoramas.set(style, new Map());
      const byDaylight = panoramas.get(style);
      if (!byDaylight.has(day)) {
        const createCanvas = (width, height) => Object.assign(document.createElement("canvas"), { width, height });
        const colors = day > 0 ? mixLandscape(style.landscape, style.daylight.landscape, day) : style.landscape;
        byDaylight.set(day, buildPanorama(scene, items, colors, createCanvas, layout));
      }
      return { skyline, panorama: byDaylight.get(day) };
    },
  };
}
