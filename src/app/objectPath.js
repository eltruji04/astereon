/**
 * The path of one object across the night, drawn on the sky when its card
 * asks for it: a point every 5 minutes from sunset to sunrise, a dot at
 * each whole hour and the time written every 2 hours. It is computed once
 * per night, object and place, and stays on the sky until it is hidden
 * from the card or another object's path is shown.
 */
import { nightAround } from "../astro/events.js";
import { samplePath, wholeHours } from "../astro/paths.js";
import { isShown } from "../ui/layers/layers.js";
import { placeKey } from "../ui/placeChoice.js";

/**
 * @param {object} options
 * @param {object} options.texts
 * @param {object} options.place the observing place
 * @param {(target: object, date: Date, options: {exact: boolean}) => object} options.positionOf
 */
export function createObjectPath({ texts, place, positionOf }) {
  let target = null; // { kind, id } whose path is drawn
  let cache = { key: "", path: null };

  /** Whether this object's path is the one on the sky. */
  const isOf = (object) => Boolean(target && object && target.kind === object.kind && target.id === object.id);

  return {
    isOf,

    /** Shows this object's path, or hides it if it was already shown. */
    toggle(object) {
      target = isOf(object) ? null : { kind: object.kind, id: object.id };
    },

    /** The path to draw for the night of this moment (the coming night, by day), or null. */
    current(date, layers) {
      if (!target || !isShown(target, layers)) return null;
      const night = nightAround(date, place);
      const key = `${target.kind}:${target.id}:${+night.sunset}:${placeKey(place)}`;
      if (cache.key !== key) {
        const object = target;
        const positionAt = (moment) => positionOf(object, moment, { exact: true });
        const hours = wholeHours(night.sunset, night.sunrise, place.timeZone).map(({ date: moment, hour }) => ({
          date: moment,
          ...positionAt(moment),
          label: hour % 2 === 0 ? texts.formatTime(moment, place.timeZone) : null,
        }));
        cache = { key, path: { points: samplePath(positionAt, night.sunset, night.sunrise), hours } };
      }
      return cache.path;
    },
  };
}
