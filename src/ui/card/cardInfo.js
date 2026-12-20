/**
 * What the object card shows: title, subtitle, facts and "how to observe",
 * as ready-to-show text. No drawing and no page elements here, so it can be
 * tested on its own; src/ui/card/card.js puts it on the screen.
 */

import { compassIndex } from "../../astro/angles.js";
import { createSkyContext, starToHorizontal } from "../../astro/coordinates.js";
import { constellationOf, nearestCulmination, tonight } from "../../astro/events.js";
import { MAX_ELEMENTS_AGE_DAYS, elementsAgeDays, findPasses, satellitePosition } from "../../astro/satellites.js";
import { MOON_FACTS, jupiterMoons } from "../../astro/jupiterMoons.js";
import { bodyPosition, toObserver } from "../../astro/solarSystem.js";
import { placeName } from "../placeChoice.js";
import { starDetails, starTitle } from "./starText.js";

const KM_PER_AU = 149_597_870.7;

/**
 * @param {{kind: "star", star: object} | {kind: "body", id: string} | {kind: "deepsky", object: object}
 *   | {kind: "satellite", id: string, record: object} | {kind: "moon", id: string}} object
 *   a star from stars.json, a Solar System body by Astronomy Engine id, a
 *   galaxy, cluster or nebula from deepsky.json, or a satellite
 *   ready for SGP4 (see src/astro/satellites.js), or one of Jupiter's four big
 *   moons (see src/astro/jupiterMoons.js)
 * @param {Date} date
 * @param {{latDeg: number, lonDeg: number, timeZone: string}} location
 * @param {object} texts from i18n
 * @param {{simulated?: boolean}} [options] simulated: the date is not now but
 *   one picked with the time control, so "altitude now" names its time
 * @returns {{
 *   title: string,
 *   subtitle: string,
 *   icon: {kind: "star", colorIndex: number} | {kind: "body", id: string} | {kind: "deepsky", type: string}
 *     | {kind: "satellite", lit: boolean},
 *   facts: Array<{label: string, value: string}>,
 *   howTo: string[],
 *   passes?: {title: string, items: Array<{day: string, text: string}>, empty: string | null, note: string},
 *   sections?: Array<{title: string, text: string}>,
 *   path?: boolean,
 * }} path: whether the card offers to draw its path tonight sections: for stars, "Qué es" and "Su nombre", after "Cómo observarlo"
 */
export function cardInfo(object, date, location, texts, { simulated = false } = {}) {
  const t = texts.card;
  const number = (value, digits = 0) => texts.formatNumber(value, digits);
  const clock = (moment) => texts.formatTime(moment, location.timeZone);
  if (object.kind === "satellite") return satelliteCardInfo(object, date, location, texts, simulated);
  if (object.kind === "moon") return moonCardInfo(object, date, location, texts, simulated);

  // A deep-sky object stays still among the stars: it rises and sets like one
  const fixed = object.kind === "star" ? object.star : object.kind === "deepsky" ? object.object : null;
  const target = fixed
    ? { kind: "star", raHours: fixed.raHours, decDeg: fixed.decDeg }
    : { kind: "body", id: object.id };
  const { symbol, name: latinName } = constellationOf(target, date, location);
  const constellation = texts.constellations[symbol] ?? latinName;

  let info;
  if (object.kind === "star") {
    const { star } = object;
    // Every star gets a name (its catalog one if it has no proper
    // name), its kind, distance and temperature
    const details = starDetails(star, date, texts);
    info = {
      title: starTitle(star, texts),
      subtitle: details.subtitleKind
        ? t.star.subtitle(details.subtitleKind, constellation)
        : t.starSubtitle(constellation),
      details,
      icon: { kind: "star", colorIndex: star.colorIndex },
      position: starToHorizontal(star, createSkyContext(date, location)),
      mag: star.mag,
    };
  } else if (object.kind === "deepsky") {
    const dso = object.object;
    info = {
      title: texts.pick(dso.name),
      subtitle: t.bodySubtitle(t.deepSkyTypes[dso.type], constellation),
      icon: { kind: "deepsky", type: dso.type },
      position: starToHorizontal(dso, createSkyContext(date, location)),
      mag: dso.mag,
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
  } else if (info.mag !== null) {
    // Some deep-sky objects have no magnitude in the catalog: no brightness then
    facts.push({ label: t.facts.brightness, value: t.magnitude(number(info.mag, 1)) });
  }
  if (object.kind === "deepsky") {
    facts.push({ label: t.facts.size, value: sizeText(object.object.sizeArcmin, t, number) });
  }
  const altitudeLabel = simulated ? t.facts.altitudeAt(clock(date)) : t.facts.altitudeNow;
  facts.push({ label: altitudeLabel, value: t.altitudeDirection(number(altDeg), direction) });
  facts.push(riseSetFact(event, t, clock));
  if (fixed) {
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

  if (info.details) facts.push(...info.details.facts);

  return {
    title: info.title,
    subtitle: info.subtitle,
    icon: info.icon,
    facts,
    howTo,
    // Its path during the night can be drawn (not for satellites, which go round many times)
    path: true,
    ...(info.details ? { sections: info.details.sections } : {}),
  };
}

function riseSetFact(event, t, clock) {
  switch (event.type) {
    case "set":
      return { label: t.facts.sets, value: clock(event.date) };
    case "rise":
      return { label: t.facts.rises, value: clock(event.date) };
    case "allNight":
      return { label: t.facts.visible, value: t.allNight };
    case "untilDawn":
      return { label: t.facts.visible, value: t.untilDawn };
    default:
      return { label: t.facts.visible, value: t.notTonight };
  }
}

/**
 * How big an object looks: in degrees from 1° (60′) up, like "10,8° × 9,2°";
 * in arcminutes below, like "32′". One number if it is round.
 *
 * @param {[number, number]} sizeArcmin long and short side
 */
export function sizeText([majorArcmin, minorArcmin], t, number) {
  const round = Math.abs(majorArcmin - minorArcmin) < 0.5;
  if (majorArcmin >= 60) {
    const major = number(majorArcmin / 60, 1);
    return round ? t.sizeDegrees(major) : t.sizeDegrees2(major, number(minorArcmin / 60, 1));
  }
  const major = number(Math.round(majorArcmin));
  return round ? t.sizeArcmin(major) : t.sizeArcmin2(major, number(Math.round(minorArcmin)));
}

/** The Moon in km (to the nearest 100 km); everything else in astronomical units. */
function distanceText(id, distAu, t, number) {
  if (id === "Moon") return t.km(number(Math.round((distAu * KM_PER_AU) / 100) * 100));
  return t.au(number(distAu, 2));
}

/** Passes computed recently, so the card can refresh every few seconds without recomputing them. */
const passCache = new Map();

/**
 * The next visible passes, computed at most once a minute for each satellite
 * (finding them takes some tens of milliseconds).
 */
function nextPasses(object, date, location) {
  const key = `${object.id}|${object.record.epoch.getTime()}|${Math.floor(date / 60_000)}|${location.latDeg},${location.lonDeg}`;
  if (!passCache.has(key)) {
    if (passCache.size > 20) passCache.clear();
    passCache.set(key, findPasses(object.record, date, location, { days: 10, maxPasses: 3 }));
  }
  return passCache.get(key);
}

/**
 * The card of a satellite: where it is, whether the Sun lights
 * it, how high and fast it goes, how recent its orbit data is, and its next
 * visible passes over Montevideo.
 */
function satelliteCardInfo(object, date, location, texts, simulated) {
  const t = texts.card;
  const s = t.satellite;
  const number = (value, digits = 0) => texts.formatNumber(value, digits);
  const clock = (moment) => texts.formatTime(moment, location.timeZone);
  const day = (moment) => texts.formatDay(moment, location.timeZone);
  const type = t.satelliteTypes[object.id];
  const base = { title: texts.satellites.names[object.id], icon: { kind: "satellite", id: object.id, lit: false } };
  const elementsFact = {
    label: t.facts.elements,
    value: s.elementsDate(day(object.record.epoch), clock(object.record.epoch)),
  };

  const position =
    Math.abs(elementsAgeDays(object.record, date)) <= MAX_ELEMENTS_AGE_DAYS
      ? satellitePosition(object.record, date, location, { shadow: true })
      : null;
  if (!position) {
    return { ...base, subtitle: type, facts: [elementsFact], howTo: [s.tooOld] };
  }

  const up = position.altDeg >= 0;
  const lit = position.shadow < 0.5;
  const altDeg = Math.round(position.altDeg);
  const direction = texts.directions[compassIndex(position.azDeg)];
  const altitudeLabel = simulated ? t.facts.altitudeAt(clock(date)) : t.facts.altitudeNow;
  const facts = [
    { label: altitudeLabel, value: up ? t.altitudeDirection(number(altDeg), direction) : s.belowHorizon },
    { label: t.facts.sunlight, value: lit ? s.sunlit : s.inShadow },
    { label: t.facts.heightKm, value: t.km(number(Math.round(position.heightKm))) },
    // km/s to km/h, to the nearest 100 km/h
    { label: t.facts.speed, value: s.speed(number(Math.round((position.speedKmS * 3600) / 100) * 100)) },
    elementsFact,
  ];

  const when = t.when(simulated ? clock(date) : null);
  const howTo = [
    !up
      ? s.howToDown(when)
      : lit
        ? s.howToLit(when, direction, number(altDeg))
        : s.howToShadow(when, direction, number(altDeg)),
    s.whyTwilight,
  ];

  const compass = (azDeg) => texts.directions[compassIndex(azDeg)];
  const items = nextPasses(object, date, location).map(({ visible }) => {
    const times = s.passTimes(clock(visible.start.date), clock(visible.end.date));
    const deg = number(Math.round(visible.highest.altDeg));
    const [from, to] = [compass(visible.start.azDeg), compass(visible.end.azDeg)];
    return {
      day: day(visible.start.date),
      text: from === to ? s.passOneSide(times, deg, from) : s.pass(times, deg, from, to),
    };
  });

  return {
    ...base,
    subtitle: t.satelliteSubtitle(type, number(Math.round(position.heightKm))),
    icon: { kind: "satellite", id: object.id, lit },
    facts,
    howTo,
    passes: {
      title: s.passesTitle,
      items,
      empty: items.length ? null : s.noPasses(placeName(texts, location)),
      note: s.passesNote,
    },
  };
}

/**
 * One of Jupiter's four big moons: where it is next to Jupiter now, its size
 * and how long it takes to go around. It is where Jupiter is, and needs binoculars.
 */
function moonCardInfo(object, date, location, texts, simulated) {
  const t = texts.card;
  const m = t.moon;
  const number = (value, digits = 0) => texts.formatNumber(value, digits);
  const clock = (moment) => texts.formatTime(moment, location.timeZone);
  const jupiter = bodyPosition("Jupiter", date, toObserver(location));
  const moon = jupiterMoons(date).find((each) => each.id === object.id);
  const { symbol, name: latinName } = constellationOf({ kind: "body", id: "Jupiter" }, date, location);
  const constellation = texts.constellations[symbol] ?? latinName;
  const altDeg = Math.round(jupiter.altDeg);
  const direction = texts.directions[compassIndex(jupiter.azDeg)];
  const facts = MOON_FACTS[object.id];

  // Next to Jupiter: hidden, in its shadow, crossing in front, or how far and to which side
  let where;
  if (moon.behind) where = m.behind;
  else if (moon.inShadow) where = m.inShadow;
  else if (moon.inFront) where = m.inFront;
  else {
    const side =
      Math.abs(moon.eastArcsec) >= Math.abs(moon.northArcsec)
        ? moon.eastArcsec > 0
          ? m.sides.east
          : m.sides.west
        : moon.northArcsec > 0
          ? m.sides.north
          : m.sides.south;
    const apart =
      moon.sepArcsec >= 60 ? t.sizeArcmin(number(moon.sepArcsec / 60, 1)) : m.arcsec(number(moon.sepArcsec));
    where = m.apart(apart, side);
  }

  const altitudeLabel = simulated ? t.facts.altitudeAt(clock(date)) : t.facts.altitudeNow;
  const when = t.when(simulated ? clock(date) : null);
  const howTo = [jupiter.altDeg > 0 ? m.howToUp(when, direction, number(altDeg)) : t.howToDown(when)];
  if (jupiter.altDeg > 0 && (moon.behind || moon.inShadow || moon.inFront)) howTo.push(m.notSeen(where));

  return {
    title: texts.jupiterMoons[object.id],
    subtitle: m.subtitle(constellation),
    icon: { kind: "moon" },
    facts: [
      { label: t.facts.brightness, value: t.magnitude(number(moon.mag, 1)) },
      { label: altitudeLabel, value: t.altitudeDirection(number(altDeg), direction) },
      { label: m.whereLabel, value: where },
      { label: m.diameter, value: t.km(number(facts.diameterKm)) },
      { label: m.period, value: m.days(number(facts.periodDays, facts.periodDays < 10 ? 2 : 1)) },
    ],
    howTo,
    path: false,
  };
}
