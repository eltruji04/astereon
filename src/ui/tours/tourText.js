/**
 * Guided tours: what the tour card says at each stop. Pure, so it
 * can be tested; src/ui/tours/tourCard.js shows it.
 *
 * Why each stop is worth a look comes from data that already has its
 * sources: the first sentences of the object's card (public/data/cards.json,
 * with its sources) or, for stars without a card, the card's "Qué es"
 * (src/ui/card/starText.js, from HYG, Mamajek and Ballesteros). Each tour adds
 * its own line: when the object is highest tonight (the season, the
 * planets, the deep sky), its rank among the brightest or the nearest, or
 * what its color says. Finding the south or the north has its own texts
 * (src/i18n, sources in the README).
 */

import { compassIndex } from "../../astro/angles.js";
import { highestTonight } from "../../astro/tours.js";
import { lightYears } from "../../astro/stellar.js";
import { starDetails, starTitle } from "../card/starText.js";

/** The card's lead gets two sentences only if they fit in this many characters. */
export const LEAD_MAX_CHARS = 200;

/**
 * The first sentence of a text, and the second one too if both fit.
 * A dot inside a number ("4.500 millones") does not end a sentence.
 */
export function leadSentences(text, maxChars = LEAD_MAX_CHARS) {
  // A new sentence starts with a capital letter, an opening question mark (U+00BF) or a quote
  const sentences = text.trim().split(/(?<=[.!?\u00BB])\s+(?=[\p{Lu}\u00BF\u00AB])/u);
  let lead = sentences[0];
  if (sentences[1] && lead.length + 1 + sentences[1].length <= maxChars) lead += ` ${sentences[1]}`;
  return lead;
}

/** The stop's object as a target for the rise, set and culmination searches. */
function eventTarget(target, fixed) {
  return target.kind === "body"
    ? { kind: "body", id: target.id }
    : { kind: "star", raHours: fixed.raHours, decDeg: fixed.decDeg };
}

/**
 * Everything the card shows at one stop.
 *
 * @param {{id: string}} tour
 * @param {object} stop from buildTours (src/astro/tours.js)
 * @param {{altDeg: number, azDeg: number}} position where it is at the time shown
 * @param {object} context
 * @param {object} context.texts from i18n
 * @param {Date} context.date the time shown
 * @param {{latDeg: number, lonDeg: number, timeZone: string}} context.location
 * @param {object} context.cards cards.json's cards, by key
 * @param {Map} context.starsById
 * @param {Map} context.deepSkyById
 * @param {boolean} context.simulated the sky shows another time than now
 * @returns {{title: string, kind: string, where: string, why: string, hasCard: boolean}}
 */
export function stopText(tour, stop, position, { texts, date, location, cards, starsById, deepSkyById, simulated }) {
  const t = texts.tours;
  const number = (value, digits = 0) => texts.formatNumber(value, digits);
  const clock = (moment) => texts.formatTime(moment, location.timeZone);
  const { target } = stop;

  // Where to look, at the time shown
  const direction = texts.directions[compassIndex(position.azDeg)];
  let where = position.altDeg < 0 ? t.below : t.where(direction, Math.round(position.altDeg));
  if (simulated) where += ` · ${t.atTime(clock(date))}`;

  // Finding the south or the north: its own titles and texts
  if (tour.id === "pole") {
    const words = t.pole[stop.hemisphere];
    const kind =
      target.kind === "point"
        ? t.point
        : target.kind === "constellation"
          ? texts.search.constellation
          : texts.search.star;
    const why = words.texts[stop.step](Math.round(Math.abs(location.latDeg)));
    return { title: words.titles[stop.step], kind, where, why, hasCard: target.kind === "star" };
  }

  const star = target.kind === "star" ? starsById.get(target.id) : null;
  const object = target.kind === "deepsky" ? deepSkyById.get(target.id) : null;
  const card = cards[target.kind === "body" ? target.id.toLowerCase() : target.id];
  const lead = card ? leadSentences(texts.pick(card.summary) ?? "") : null;
  const details = star ? starDetails(star, date, texts) : null;

  let title;
  let kind;
  if (star) {
    title = starTitle(star, texts);
    kind = details.subtitleKind ?? texts.search.star;
  } else if (object) {
    title = texts.pick(object.name);
    kind = texts.card.deepSkyTypes[object.type];
  } else {
    title = texts.bodies[target.id];
    kind = texts.card.bodyTypes[target.id];
  }

  /** "Esta noche pasa por lo más alto a las 23:40, a 54° de altura." */
  const whyNow = () => {
    const highest = highestTonight(eventTarget(target, star ?? object), date, location);
    if (highest.when !== "at") return t[highest.when];
    const words = highest.past ? t.culminated : t.culminates;
    return words(clock(highest.date), Math.round(highest.altDeg));
  };
  /** What it is: the card's lead, or "Es una gigante anaranjada (tipo K5 III)." */
  const what = lead ?? details?.parts.whatIs ?? "";

  const lines = [];
  if (tour.id === "brightest") {
    const mag = number(star.mag, 1).replace("-", "−");
    lines.push(
      stop.rank === 1 ? t.brightestFirst(mag) : t.brightestRank(stop.rank, mag),
      lead ? leadSentences(lead, 0) : what,
    );
  } else if (tour.id === "nearest") {
    const ly = details.parts.lightYears ?? number(lightYears(star.distPc), 1);
    lines.push(
      stop.rank === 1 ? t.nearestFirst(ly) : t.nearestRank(ly),
      details.parts.whatIs ?? "",
      details.parts.light ?? "",
    );
  } else if (tour.id === "colors") {
    if (stop.rank === 1) lines.push(t.colorsFirst);
    lines.push(details.parts.whatIs ?? "", details.parts.surface ?? "");
  } else if (stop.faint) {
    // Uranus and Neptune: one sentence of the card (Neptune's second one already says binoculars)
    lines.push(lead ? leadSentences(lead, 0) : what, t.faint, whyNow());
  } else {
    lines.push(what, whyNow());
  }

  return { title, kind, where, why: lines.filter(Boolean).join(" "), hasCard: true };
}

/**
 * A tour's name and the line under it in the list.
 *
 * @param {{id: string, stops: Array}} tour
 * @param {(stop: object) => string} stopName the name of a stop's object
 * @param {object} context
 * @param {object} context.texts
 * @param {Date} context.date the tour's moment
 * @param {string} context.timeZone
 * @param {number} context.latDeg
 * @returns {{name: string, description: string, count: string}}
 */
export function tourSummary(tour, stopName, { texts, date, timeZone, latDeg }) {
  const t = texts.tours;
  const hemisphere = latDeg < 0 ? "south" : "north";
  let name;
  if (tour.id === "season") {
    const month = Number(date.toLocaleDateString("en-US", { timeZone, month: "numeric" })) - 1;
    name = t.names.season(texts.specialDate.months[month]);
  } else if (tour.id === "pole") {
    name = t.names.pole[hemisphere];
  } else {
    name = t.names[tour.id];
  }
  if (tour.stops.length < 2) return { name, description: t.none, count: "" };
  const description =
    tour.id === "pole"
      ? t.poleDescription[hemisphere]
      : t.examples(tour.stops.slice(0, 3).map(stopName), tour.stops.length > 3);
  return { name, description, count: t.stops(tour.stops.length) };
}
