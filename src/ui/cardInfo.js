/**
 * What the object card shows: title, subtitle, facts and "how to observe",
 * as ready-to-show text. No drawing and no page elements here, so it can be
 * tested on its own; src/ui/card.js puts it on the screen.
 */

import { compassIndex } from "../astro/angles.js";
import { createSkyContext, starToHorizontal } from "../astro/coordinates.js";
import { constellationOf, nearestCulmination, tonight } from "../astro/events.js";
import { bodyPosition, toObserver } from "../astro/solarSystem.js";

const KM_PER_AU = 149_597_870.7;

/**
 * @param {{kind: "star", star: object} | {kind: "body", id: string}} object
 *   a star from stars.json, or a Solar System body by Astronomy Engine id
 * @param {Date} date
 * @param {{latDeg: number, lonDeg: number, timeZone: string}} location
 * @param {object} texts from i18n
 * @param {{simulated?: boolean}} [options] simulated: the date is not now but
 *   one picked with the time control (step 23), so "altitude now" names its time
 * @returns {{
 *   title: string,
 *   subtitle: string,
 *   icon: {kind: "star", colorIndex: number} | {kind: "body", id: string},
 *   facts: Array<{label: string, value: string}>,
 *   howTo: string[],
 * }}
 */
export function cardInfo(object, date, location, texts, { simulated = false } = {}) {
  const t = texts.card;
  const number = (value, digits = 0) => texts.formatNumber(value, digits);
  const clock = (moment) => texts.formatTime(moment, location.timeZone);

  const target =
    object.kind === "star"
      ? { kind: "star", raHours: object.star.raHours, decDeg: object.star.decDeg }
      : { kind: "body", id: object.id };
  const { symbol, name: latinName } = constellationOf(target, date, location);
  const constellation = texts.constellations[symbol] ?? latinName;

  let info;
  if (object.kind === "star") {
    const { star } = object;
    info = {
      title: texts.pick(star.name) ?? t.unnamedStar,
      subtitle: t.starSubtitle(constellation),
      icon: { kind: "star", colorIndex: star.colorIndex },
      position: starToHorizontal(star, createSkyContext(date, location)),
      mag: star.mag,
    };
  } else {
    const body = bodyPosition(object.id, date, toObserver(location));
    info = {
      title: texts.bodies[object.id],
      subtitle: t.bodySubtitle(t.bodyTypes[object.id], constellation),
      icon: { kind: "body", id: object.id },
      position: body,
      mag: body.mag,
      body,
    };
  }

  const altDeg = Math.round(info.position.altDeg);
  const direction = texts.directions[compassIndex(info.position.azDeg)];
  const { up, event } = tonight(target, date, location);
  const culmination = nearestCulmination(target, date, location);

  const facts = [];
  // For the Moon, how much of it is lit says more than its magnitude
  if (object.kind === "body" && object.id === "Moon") {
    facts.push({ label: t.facts.lit, value: t.percent(number(Math.round(info.body.phaseFraction * 100))) });
  } else {
    facts.push({ label: t.facts.brightness, value: t.magnitude(number(info.mag, 1)) });
  }
  const altitudeLabel = simulated ? t.facts.altitudeAt(clock(date)) : t.facts.altitudeNow;
  facts.push({ label: altitudeLabel, value: t.altitudeDirection(number(altDeg), direction) });
  facts.push(riseSetFact(event, t, clock));
  if (object.kind === "star") {
    facts.push({
      label: t.facts.highest,
      value: t.timeAltitude(clock(culmination.date), number(Math.round(culmination.altDeg))),
    });
  } else {
    facts.push({ label: t.facts.distance, value: distanceText(object.id, info.body.distAu, t, number) });
  }

  const howTo = [];
  if (object.kind === "body" && object.id === "Sun") howTo.push(t.sunWarning);
  const when = t.when(simulated ? clock(date) : null);
  howTo.push(up ? t.howToUp(when, direction, number(altDeg)) : t.howToDown(when));
  if (culmination.altDeg > 0) {
    const time = clock(culmination.date);
    howTo.push(culmination.past ? t.highestPast(time) : t.highestNext(time));
  }

  return { title: info.title, subtitle: info.subtitle, icon: info.icon, facts, howTo };
}

function riseSetFact(event, t, clock) {
  switch (event.type) {
    case "set":
      return { label: t.facts.sets, value: clock(event.date) };
    case "rise":
      return { label: t.facts.rises, value: clock(event.date) };
    case "allNight":
      return { label: t.facts.visible, value: t.allNight };
    default:
      return { label: t.facts.visible, value: t.notTonight };
  }
}

/** The Moon in km (to the nearest 100 km); everything else in astronomical units. */
function distanceText(id, distAu, t, number) {
  if (id === "Moon") return t.km(number(Math.round((distAu * KM_PER_AU) / 100) * 100));
  return t.au(number(distAu, 2));
}
