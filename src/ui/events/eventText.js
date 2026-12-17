/**
 * How an event is told: its icon, a title and one line of detail.
 * Used by the events panel and by "Tonight in 30 seconds".
 */

import { compassIndex } from "../../astro/angles.js";

const svg = (path, size = 20) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${path}</svg>`;
export { svg };

/** One small drawing per kind of event. */
export const EVENT_ICONS = {
  meteors: svg('<path d="M4 4l9 9M9 3l8 8M3 9l8 8"/><circle cx="17" cy="17" r="3"/>'),
  moonPhase: svg('<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>'),
  solarEclipse: svg(
    '<circle cx="12" cy="12" r="7"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/><circle cx="14" cy="11" r="5.5" fill="currentColor" stroke="none" opacity=".55"/>',
  ),
  lunarEclipse: svg(
    '<circle cx="12" cy="12" r="8"/><path d="M12 4a8 8 0 0 1 0 16" fill="currentColor" stroke="none" opacity=".55"/>',
  ),
  conjunction: svg('<circle cx="8" cy="12" r="4"/><circle cx="17" cy="11" r="2.5"/>'),
  // The ISS's shape, simplified: the truss, a pair of solar wings at each end and the modules
  issPass: svg(
    '<path d="M2 12h20"/><rect x="2.5" y="3.5" width="3.5" height="6"/><rect x="2.5" y="14.5" width="3.5" height="6"/><rect x="18" y="3.5" width="3.5" height="6"/><rect x="18" y="14.5" width="3.5" height="6"/><rect x="10.75" y="8" width="2.5" height="8" rx="1" fill="currentColor"/>',
  ),
};

/**
 * Title and one line of detail for an event.
 *
 * @param {object} event from src/astro/skyEvents.js
 * @param {object} texts from i18n
 * @param {{timeZone: string}} location
 * @returns {{title: string, detail: string}}
 */
export function describeEvent(event, texts, location) {
  const t = texts.events;
  const clock = (date) => texts.formatTime(date, location.timeZone);
  const number = (value, digits = 0) => texts.formatNumber(value, digits);
  const direction = (azDeg) => texts.directions[compassIndex(azDeg)];
  switch (event.type) {
    case "meteors": {
      const name = texts.pick(event.shower.name);
      const radiant = t.radiant(number(Math.round(event.radiantMaxAltDeg)));
      const rate = event.ratePerHour === null ? t.variable : t.rate(number(event.ratePerHour));
      const moon = event.moonUp && event.moonLitPct >= 50 ? t.moonBright(number(event.moonLitPct)) : t.moonDark;
      return { title: t.meteors(name), detail: `${rate} · ${radiant} · ${moon}` };
    }
    case "moonPhase":
      return event.phase === "full"
        ? { title: t.fullMoon, detail: t.fullMoonDetail }
        : { title: t.newMoon, detail: t.newMoonDetail };
    case "solarEclipse":
      return {
        title: t.solarEclipse(t.solarKinds[event.kind]),
        detail: t.solarEclipseDetail(clock(event.begin), clock(event.end), number(Math.round(event.obscuration * 100))),
      };
    case "lunarEclipse":
      return {
        title: t.lunarEclipse(t.lunarKinds[event.kind]),
        detail: t.lunarEclipseDetail(clock(event.begin), clock(event.end), event.kind === "penumbral"),
      };
    case "conjunction":
      return {
        title: t.conjunction(t.bodyNames[event.bodies[0]], t.bodyNames[event.bodies[1]]),
        detail: t.conjunctionDetail(number(event.sepDeg, 1), direction(event.azDeg), number(Math.round(event.altDeg))),
      };
    case "issPass": {
      const { start, end, highest } = event.pass.visible;
      return {
        title: t.issPass,
        detail: t.issPassDetail(
          clock(start.date),
          clock(end.date),
          number(Math.round(highest.altDeg)),
          direction(highest.azDeg),
        ),
      };
    }
    default:
      return { title: "", detail: "" };
  }
}
