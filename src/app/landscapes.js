/**
 * The 3D landscapes (Parque Rodó, Pocitos and the Mirador). Each one is downloaded the
 * first time it is chosen, and its 360° panorama is drawn once per color
 * style and amount of daylight, the first time it is needed. The sky never
 * waits for them.
 *
 * The Mirador is seen from 80 m up ("kind": "elevated" in its file), so it
 * has its own drawing (src/render/elevatedLandscape.js), and its horizon
 * line goes where the river meets the sky, a little below 0°.
 */
import {
  buildElevatedPanorama,
  elevatedItems,
  elevatedLayout,
  elevatedSkyline,
  seaHorizonAltDeg,
} from "../render/elevatedLandscape.js";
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
  // id -> null while loading, then { scene, items, skyline, layout, build, horizonAltDeg,
  //   panoramas: Map(style -> Map(daylight -> strip)) }
  const landscapes = new Map();

  return {
    /** Starts downloading a landscape, if it is not here yet. */
    prepare(id) {
      if (landscapes.has(id) || !hasLandscape(place)) return;
      landscapes.set(id, null);
      loadLandscape(id).then((scene) => {
        const lightAzDeg = SKY_STYLE.landscape.lightFromAzDeg;
        const elevated = scene.kind === "elevated";
        const items = elevated ? elevatedItems(scene, lightAzDeg) : sceneItems(scene, lightAzDeg);
        const skyline = elevated ? elevatedSkyline(scene, items) : skylineOf(items);
        landscapes.set(id, {
          scene,
          items,
          skyline,
          layout: elevated ? elevatedLayout(skyline) : panoramaLayout(skyline),
          build: elevated ? buildElevatedPanorama : buildPanorama,
          horizonAltDeg: elevated ? seaHorizonAltDeg(scene.viewpoint.eyeM) : 0,
          panoramas: new Map(),
        });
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
      const { scene, items, skyline, layout, build, horizonAltDeg, panoramas } = landscape;
      if (!panoramas.has(style)) panoramas.set(style, new Map());
      const byDaylight = panoramas.get(style);
      if (!byDaylight.has(day)) {
        const createCanvas = (width, height) => Object.assign(document.createElement("canvas"), { width, height });
        const colors = day > 0 ? mixLandscape(style.landscape, style.daylight.landscape, day) : style.landscape;
        byDaylight.set(day, build(scene, items, colors, createCanvas, layout));
      }
      return { skyline, panorama: byDaylight.get(day), horizonAltDeg };
    },
  };
}
