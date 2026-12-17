/**
 * What happens during a night, for a row under the time control's bar:
 * the Moon rising and setting, each planet that can be seen by eye coming
 * into view or going away while the sky is dark, the ISS's visible passes
 * and the night's events (a meteor shower's best moment, eclipses,
 * conjunctions, full and new Moon), in up to two lines; marks at the same
 * moment become one label, with their icons together and the time.
 */

import { FAINT_PLANET_IDS } from "../../astro/solarSystem.js";
import { EVENT_ICONS, describeEvent, svg } from "../events/eventText.js";
import { eventTarget } from "../tonight/tonightContent.js";

const ICON_SIZE = 12;
const small = (icon) => icon.replace('width="20" height="20"', `width="${ICON_SIZE}" height="${ICON_SIZE}"`);

/** One small icon per kind of mark. */
export const MARK_ICONS = {
  moon: small(EVENT_ICONS.moonPhase),
  planet: svg(
    '<circle cx="12" cy="12" r="5"/><path d="M3.5 14.5c-1.5 2 1 3 5 2s9-4 11.5-6.5c2-2 1-3.5-2.5-3"/>',
    ICON_SIZE,
  ),
  issPass: small(EVENT_ICONS.issPass),
  meteors: small(EVENT_ICONS.meteors),
  moonPhase: small(EVENT_ICONS.moonPhase),
  solarEclipse: small(EVENT_ICONS.solarEclipse),
  lunarEclipse: small(EVENT_ICONS.lunarEclipse),
  conjunction: small(EVENT_ICONS.conjunction),
};

/**
 * The marks of one night.
 *
 * A planet's mark is when it gets 10° high or goes below that, with the
 * Sun at least 6° below the horizon (when tonightSky says it can be seen).
 * Only while the sky is fully dark: a planet already up at dusk, or still
 * up at dawn, gets no mark (the bar already shows the sunset and sunrise).
 * Uranus and Neptune need binoculars: no marks.
 *
 * @param {ReturnType<import("../../astro/tonightSky.js").tonightSky>} sky
 * @returns {Array<{date: Date, kind: string, id?: string, event?: object}>} by date;
 *   kind: "moonRise", "moonSet", "planetRise", "planetSet", or the event's type
 */
export function nightMarks(sky) {
  const { night, moon, planets, events } = sky;
  const darkFrom = night.darkFrom ?? night.sunset;
  const darkTo = night.darkTo ?? night.sunrise;
  const marks = [];
  if (moon.rise) marks.push({ date: moon.rise, kind: "moonRise" });
  if (moon.set) marks.push({ date: moon.set, kind: "moonSet" });
  for (const planet of planets) {
    if (FAINT_PLANET_IDS.includes(planet.id)) continue;
    if (planet.from > darkFrom && planet.from < darkTo)
      marks.push({ date: planet.from, kind: "planetRise", id: planet.id });
    if (planet.to > darkFrom && planet.to < darkTo) marks.push({ date: planet.to, kind: "planetSet", id: planet.id });
  }
  for (const event of events) marks.push({ date: event.date, kind: event.type, event });
  return marks.sort((a, b) => a.date - b.date);
}

/**
 * Icon, short label and the whole sentence of a mark.
 *
 * @param {{kind: string, id?: string, event?: object}} mark
 * @param {object} texts from i18n
 * @param {{timeZone: string}} location
 * @returns {{icon: string, label: string, text: string}} label: under the bar
 *   ("Júpiter ↑"); text: for the tooltip and screen readers ("Desde las 00:35 se ve Júpiter")
 */
export function describeMark(mark, texts, location) {
  const t = texts.time.marks;
  const clock = texts.formatTime(mark.date, location.timeZone);
  const name = mark.id && texts.events.bodyNames[mark.id];
  switch (mark.kind) {
    case "moonRise":
      return { icon: MARK_ICONS.moon, label: t.moonShort(true), text: t.moonRise(clock) };
    case "moonSet":
      return { icon: MARK_ICONS.moon, label: t.moonShort(false), text: t.moonSet(clock) };
    case "planetRise":
      return { icon: MARK_ICONS.planet, label: t.planetShort(name, true), text: t.planetRise(name, clock) };
    case "planetSet":
      return { icon: MARK_ICONS.planet, label: t.planetShort(name, false), text: t.planetSet(name, clock) };
    default: {
      const { title } = describeEvent(mark.event, texts, location);
      return {
        icon: MARK_ICONS[mark.kind] ?? "",
        label: t.eventShort[mark.kind] ?? title,
        text: `${clock} · ${title}`,
      };
    }
  }
}

/**
 * What to look at for a mark: the Moon, the planet, or what the event
 * shows (the ISS, the Moon...); null for a meteor shower (its radiant is in the event).
 *
 * @returns {{kind: string, id: string} | null}
 */
export function markTarget(mark) {
  if (mark.kind === "moonRise" || mark.kind === "moonSet") return { kind: "body", id: "Moon" };
  if (mark.kind === "planetRise" || mark.kind === "planetSet") return { kind: "body", id: mark.id };
  return eventTarget(mark.event);
}

/** Marks closer in time than this are the same moment for the bar: one label. */
export const SAME_MOMENT_MS = 15 * 60_000;

/**
 * Puts the marks on the bar, each at its time with its label under it:
 *
 * - marks less than 15 minutes apart are one label, with their icons
 *   together and the time of the first ("☾ ♄ 00:34");
 * - a label that would touch the one before goes one line lower (two lines);
 * - if both lines are taken there, it joins the last label.
 *
 * @param {Array<{date: Date, icon: string, label: string, text: string}>} marks by date
 * @param {(date: Date) => number} xOf where a moment is on the bar, in CSS pixels
 * @param {(label: string, icons: number) => number} widthOf how wide a label is, in CSS pixels
 * @param {(date: Date) => string} clock "00:34"
 * @param {{rows?: number, gapPx?: number}} [options]
 * @returns {Array<{date: Date, x: number, row: number, width: number, icons: string[], label: string,
 *   text: string, marks: object[]}>}
 */
export function groupMarks(marks, xOf, widthOf, clock, { rows = 2, gapPx = 6 } = {}) {
  const groups = [];
  const rowEnds = Array(rows).fill(Number.NEGATIVE_INFINITY);
  const join = (group, mark) => {
    group.marks.push(mark);
    if (!group.icons.includes(mark.icon)) group.icons.push(mark.icon);
    group.label = clock(group.date);
    group.text = `${group.text} · ${mark.text}`;
    group.width = widthOf(group.label, group.icons.length);
    rowEnds[group.row] = group.x + group.width / 2;
  };
  for (const mark of marks) {
    const last = groups.at(-1);
    if (last && mark.date - last.date < SAME_MOMENT_MS) {
      join(last, mark);
      continue;
    }
    const x = xOf(mark.date);
    const width = widthOf(mark.label, 1);
    const row = rowEnds.findIndex((end) => x - width / 2 >= end + gapPx);
    if (row < 0) {
      join(last, mark);
      continue;
    }
    rowEnds[row] = x + width / 2;
    groups.push({
      date: mark.date,
      x,
      row,
      width,
      icons: [mark.icon],
      label: mark.label,
      text: mark.text,
      marks: [mark],
    });
  }
  return groups;
}
