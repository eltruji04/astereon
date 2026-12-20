/**
 * "Tonight in 30 seconds": the pieces of the summary as HTML.
 * The night's note, three short facts, the clouds hour by hour and what
 * is worth seeing (each one can be tapped). The
 * welcome screen (tonightScreen.js) puts them together.
 */

import { compassIndex } from "../../astro/angles.js";
import { FAINT_PLANET_IDS } from "../../astro/solarSystem.js";
import { nightHours } from "../../services/weather.js";
import { EVENT_ICONS, describeEvent, svg } from "../events/eventText.js";

export const TONIGHT_ICONS = {
  planet: svg('<circle cx="12" cy="12" r="5"/><path d="M3.5 14.5c-1.5 2 1 3 5 2s9-4 11.5-6.5c2-2 1-3.5-2.5-3"/>'),
  moon: EVENT_ICONS.moonPhase,
};

/**
 * @param {object} data
 * @param {ReturnType<import("../../astro/tonightSky.js").tonightSky>} data.sky
 * @param {ReturnType<import("./nightNote.js").nightNote>} data.note
 * @param {object | null} data.forecast from loadWeather()
 * @param {boolean} data.isTonight the night shown is the coming one (not one picked in the time control)
 * @param {object} texts from i18n
 * @param {{timeZone: string}} location
 * @returns {{title: string, level: string | null, verdict: string, note: string, best: string,
 *   facts: string, clouds: string, highlights: string,
 *   items: Array<{date: Date, target: {kind: string, id: string} | null, event: object | null}>}}
 *   items: what each highlight button (data-item="i") shows when tapped (target null:
 *   a meteor shower, whose event says where its radiant is)
 */
export function tonightContent({ sky, note, forecast, isTonight }, texts, location) {
  const t = texts.tonight;
  const clock = (date) => texts.formatTime(date, location.timeZone);
  const day = (date) => texts.formatDay(date, location.timeZone);
  const number = (value, digits = 0) => texts.formatNumber(value, digits);
  const { night, moon } = sky;

  // The note: clouds, Moon and darkness in one sentence
  const skyWords = note.sky ? t.skies[note.sky] + (note.rainLikely ? t.rain(number(note.rainPct)) : "") : null;
  const moonTime = note.moon === "setsEarly" ? moon.set : note.moon === "risesLate" ? moon.rise : null;
  const moonWords = t.moons[note.moon](number(moon.litPct), moonTime && clock(moonTime));
  const darkWords = t.dark(number(Math.round(note.dark.hours)), clock(note.dark.from), clock(note.dark.to));
  const sentence = t.note(skyWords, moonWords, darkWords);
  const noteText = sentence.charAt(0).toUpperCase() + sentence.slice(1);

  const facts = `
    <dl class="tonight-facts">
      <div><dt>${t.factDark}</dt><dd>${t.hours(number(Math.round(note.dark.hours)))}</dd></div>
      <div><dt>${t.factMoon}</dt><dd>${texts.weather.percent(number(moon.litPct))}</dd></div>
      <div><dt>${t.factClouds}</dt><dd>${note.cloudPct === null ? "–" : texts.weather.percent(number(note.cloudPct))}</dd></div>
    </dl>`;

  // Clouds hour by hour, from sunset to sunrise; the dark hours stand out
  const hours = nightHours(forecast, night);
  const darkFrom = note.dark.from.getTime() - 30 * 60_000;
  const darkTo = note.dark.to.getTime() + 30 * 60_000;
  const bars = hours
    .map((hour) => {
      const cloud = hour.cloudPct ?? 0;
      const dark = hour.time >= darkFrom && hour.time <= darkTo;
      const label = new Date(hour.time).getUTCHours() % 3 === 0 ? clock(hour.time).slice(0, 2) : "";
      return `<span class="tonight-bar${dark ? " is-dark" : ""}" title="${clock(hour.time)} · ${texts.weather.percent(number(cloud))}">
        <span class="tonight-bar-fill" style="height:${Math.max(cloud, 3)}%"></span><span class="tonight-bar-label">${label}</span></span>`;
    })
    .join("");
  const clouds = hours.length
    ? `<div class="tonight-clouds" role="img" aria-label="${t.cloudsTitle}">${bars}</div>
       <p class="tonight-legend">${t.cloudsLegend}</p>`
    : "";

  const { highlights, items } = skyHighlights(sky, texts, location);

  return {
    title: isTonight ? t.title(day(night.sunset)) : t.titleOther(day(night.sunset)),
    level: note.level,
    verdict: note.level ? t.levels[note.level] : t.noForecast,
    note: noteText,
    best: note.level
      ? note.best
        ? t.best(clock(note.best.from), clock(note.best.to))
        : note.clearHours > 0
          ? t.noBestMoon // clear dark hours, but the Moon is up in all of them
          : t.noBest
      : "",
    facts,
    clouds,
    highlights,
    items,
  };
}

/**
 * What is worth seeing during a night, in the order it appears: the Moon,
 * the planets and the night's events, as a list of buttons (data-item="i")
 * and what each one shows when tapped. Also used by the date panel.
 *
 * @param {ReturnType<import("../../astro/tonightSky.js").tonightSky>} sky
 * @returns {{highlights: string, items: Array<{date: Date, target: object | null, event: object | null}>}}
 */
export function skyHighlights(sky, texts, location) {
  const t = texts.tonight;
  const clock = (date) => texts.formatTime(date, location.timeZone);
  const number = (value, digits = 0) => texts.formatNumber(value, digits);
  const direction = (azDeg) => texts.directions[compassIndex(azDeg)];
  const { moon } = sky;
  const entries = [];
  const add = (from, icon, title, detail, date, target, event = null) =>
    entries.push({ from, icon, title, detail, date, target, event });
  if (moon.window && moon.litPct >= 3) {
    const { from, to, best } = moon.window;
    // Setting early in the evening: say when it goes; otherwise, when it can be seen
    const detail =
      moon.set && moon.set > from && !moon.rise
        ? t.moonSets(clock(moon.set), direction(best.azDeg))
        : t.moonDetail(clock(from), clock(to), direction(best.azDeg));
    add(from, TONIGHT_ICONS.moon, t.moonTitle(moon.waxing, number(moon.litPct)), detail, best.date, {
      kind: "body",
      id: "Moon",
    });
  }
  for (const planet of sky.planets) {
    const { from, to, best } = planet;
    let detail = t.planetDetail(clock(from), clock(to), direction(best.azDeg), number(Math.round(best.altDeg)));
    if (FAINT_PLANET_IDS.includes(planet.id)) detail += ` · ${t.withBinoculars}`;
    add(from, TONIGHT_ICONS.planet, texts.bodies[planet.id], detail, best.date, { kind: "body", id: planet.id });
  }
  for (const event of sky.events) {
    const { title, detail } = describeEvent(event, texts, location);
    // ISS passes and eclipses already say their times
    const timed = event.type === "issPass" || event.type.endsWith("Eclipse");
    add(
      event.date,
      EVENT_ICONS[event.type],
      title,
      timed ? detail : `${clock(event.date)} · ${detail}`,
      event.date,
      eventTarget(event),
      event,
    );
  }
  entries.sort((a, b) => a.from - b.from);
  const items = entries.map(({ date, target, event }) => ({ date, target, event }));
  const rows = entries.map(
    ({ icon, title, detail }, i) => `<li><button class="event-item" type="button" data-item="${i}">
      <span class="event-icon">${icon}</span>
      <span class="event-text"><span class="event-title">${title}</span><span class="event-detail">${detail}</span></span>
    </button></li>`,
  );
  const highlights = `<ul class="events-list tonight-list">${rows.join("") || `<li class="weather-hint">${t.nothing}</li>`}</ul>`;

  return { highlights, items };
}

/**
 * What the sky looks toward for an event: the ISS, the Sun (solar
 * eclipse), the first body of a conjunction or the Moon. A meteor shower
 * has no object: null (main.js looks toward its radiant).
 */
export function eventTarget(event) {
  switch (event.type) {
    case "issPass":
      return { kind: "satellite", id: "iss" };
    case "conjunction":
      return { kind: "body", id: event.bodies[0] };
    case "solarEclipse":
      return { kind: "body", id: "Sun" };
    case "meteors":
      return null;
    default:
      return { kind: "body", id: "Moon" };
  }
}
