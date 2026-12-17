/**
 * The three pictures of the sky of a special date, to download or share: a
 * postcard, a round chart of the whole sky and a phone "story". The layout
 * of each one is in render/exportImage.js; here the sky of that moment is
 * drawn into them, with the words that go around it.
 */
import { compassIndex } from "../astro/angles.js";
import { createSkyContext, starToHorizontal } from "../astro/coordinates.js";
import { eclipseEvents } from "../astro/skyEvents.js";
import { FAINT_PLANET_IDS, bodyPosition, solarSystemPositions, toObserver } from "../astro/solarSystem.js";
import { EXPORT_FORMATS, SKY_SCALE, drawExport } from "../render/exportImage.js";
import { ALL_LAYERS, drawSky } from "../render/sky.js";
import { FONT, SKY_STYLE } from "../render/theme.js";
import { findPlaceName } from "../services/placeName.js";
import { isoDay, zonedParts } from "../ui/date/dateChoice.js";
import { historyFor } from "../ui/date/dayHistory.js";
import { FAMOUS, importantTarget, separationDeg } from "../ui/date/exportTarget.js";

/** The round chart stays clean: only the brightest stars, and the names of the 3 brightest things up. */
const CHART_MAX_MAG = 3;
const CHART_NAMES = 3;
const JPEG_QUALITY = 0.92;
/** Fonts the pictures use, loaded before drawing so the canvas does not fall back to another one. */
const PICTURE_FONTS = ['700 64px "Inter Variable"', '400 28px "Inter Variable"', '400 26px "JetBrains Mono Variable"'];

const clampTo = (value, min, max) => Math.min(max, Math.max(min, value));

/**
 * @param {object} options
 * @param {object} options.texts
 * @param {object} options.place the observing place
 * @param {object} options.data the loaded catalogs (stars, constellations, deepSky, milkyWay, dayFacts)
 * @param {() => object | null} options.nightLandscape the chosen landscape, in night colors
 */
export function createPictures({ texts, place, data, nightLandscape }) {
  let logoImage = null;
  function loadLogo() {
    logoImage ??= new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = `${import.meta.env.BASE_URL}favicon.svg`;
    });
    return logoImage;
  }

  /** What goes in the middle of the pictures at a moment (see exportTarget.js), and the bodies then. */
  function importantAt(date) {
    const bodies = solarSystemPositions(date, place);
    const sky = createSkyContext(date, place);
    const centers = data.constellations
      .filter((c) => FAMOUS.includes(c.id))
      .map((c) => ({ id: c.id, ...starToHorizontal({ raHours: c.center[0], decDeg: c.center[1] }, sky) }));
    const halfDay = 12 * 3_600_000;
    const events = eclipseEvents(new Date(date - halfDay), new Date(+date + halfDay), place);
    return { target: importantTarget({ date, bodies, events, constellations: centers }), bodies };
  }

  /**
   * The three pictures, as JPEG files.
   *
   * @param {Date} date
   * @param {{azDeg: number, altDeg: number, fovDeg: number} | null} userView the user's own view, if
   *   they moved it after going to the date (the postcard and the story then follow it)
   */
  async function build(date, userView) {
    await Promise.all(PICTURE_FONTS.map((font) => document.fonts.load(font).catch(() => null)));
    const [logo, found] = await Promise.all([loadLogo(), findPlaceName({ ...place }, texts)]);
    const { target, bodies } = importantAt(date);
    const center = userView ?? target;
    const content = words(date, target, userView, bodies, found, logo);
    const images = [];
    for (const format of EXPORT_FORMATS) {
      const picture = Object.assign(document.createElement("canvas"), { width: format.width, height: format.height });
      drawExport(picture.getContext("2d"), format.id, content, (ctx, box, kind) =>
        drawPictureSky(ctx, box, kind, { date, bodies, center, userView }),
      );
      const blob = await new Promise((resolve) => picture.toBlob(resolve, "image/jpeg", JPEG_QUALITY));
      images.push({
        id: format.id,
        blob,
        fileName: texts.exportImage.fileName(isoDay(date, place.timeZone), format.id),
      });
    }
    return {
      images,
      shareText: texts.exportImage.shareText(content.date, found.name),
      credit: found.source === "osm" ? texts.exportImage.placeCredit : null,
    };
  }

  /** Draws the sky of the moment inside a picture's box, always as a night sky in the normal colors. */
  function drawPictureSky(ctx, box, kind, { date, bodies, center, userView }) {
    const scale = SKY_SCALE[kind];
    const size = { width: box.width / scale, height: box.height / scale };
    const sky = Object.assign(document.createElement("canvas"), {
      width: Math.round(box.width),
      height: Math.round(box.height),
    });
    const skyCtx = sky.getContext("2d");
    skyCtx.setTransform(scale, 0, 0, scale, 0, 0);
    const chart = kind === "chart";
    const story = kind === "story";
    const view = chart
      ? { azDeg: 180, altDeg: 90, fovDeg: 180 } // the whole sky, north at the top
      : {
          azDeg: center.azDeg,
          altDeg: clampTo(center.altDeg, story ? 30 : 25, 65),
          fovDeg: userView ? clampTo(userView.fovDeg * (story ? 1.1 : 1), 30, 110) : story ? 80 : 72,
        };
    // The pictures are about the stars: by day too, the sky is drawn as at night
    const layers = {
      ...ALL_LAYERS,
      satellites: false,
      deepsky: !chart,
      milkyWay: !chart,
      landscape: !chart,
      skyColor: false,
      names: !chart,
    };
    const hits = drawSky(skyCtx, size, {
      stars: chart ? data.stars.filter((star) => star.mag <= CHART_MAX_MAG) : data.stars,
      bodies: chart ? bodies.filter((body) => !FAINT_PLANET_IDS.includes(body.id)) : bodies,
      date,
      observer: place,
      view,
      style: SKY_STYLE,
      texts,
      selected: null,
      selectedPosition: null,
      layers,
      constellations: data.constellations,
      deepSky: data.deepSky,
      milkyWay: data.milkyWay,
      satellites: [],
      landscape: layers.landscape ? nightLandscape() : null,
      path: null,
      trails: null,
      constellationNames: !chart,
    });
    if (chart) drawBrightestNames(skyCtx, size, hits);
    ctx.drawImage(sky, box.x, box.y, box.width, box.height);
  }

  /** The words of the pictures: date, place, what is in the middle and what happened that day. */
  function words(date, target, userView, bodies, found, logo) {
    const e = texts.exportImage;
    const tz = place.timeZone;
    const direction = (azDeg) => texts.directions[compassIndex(azDeg)];
    const body = (id) => bodies.find((b) => b.id === id);
    const near = () => {
      if (target.ids.length < 2) return "";
      const [a, b] = target.ids.map(body);
      return ` · ${e.near(texts.bodies[b.id], texts.formatNumber(Math.round(separationDeg(a, b)), 0))}`;
    };
    let what;
    if (userView) what = e.toward(direction(userView.azDeg));
    else if (target.reason === "eclipse") what = e.eclipse[target.ids[0] === "Sun" ? "solarEclipse" : "lunarEclipse"];
    else if (target.reason === "moon") {
      const moon = body("Moon");
      const later = bodyPosition("Moon", new Date(+date + 3_600_000), toObserver(place)).phaseFraction;
      const pct = texts.formatNumber(Math.round(moon.phaseFraction * 100), 0);
      what = e.moon(later > moon.phaseFraction, pct, direction(moon.azDeg)) + near();
    } else if (target.reason === "planet") {
      const main = body(target.ids[0]);
      what = e.body(texts.bodies[main.id], direction(main.azDeg)) + near();
    } else if (target.reason === "constellation") {
      const name = texts.constellations[target.ids[0]];
      what = e.constellation(name.charAt(0).toUpperCase() + name.slice(1));
    } else what = e.toward(direction(target.azDeg));

    const facts = historyFor(data.dayFacts, date, tz);
    const exact = facts.exact[0];
    const other = facts.sameDay.at(-1); // the most recent one
    let history = null;
    if (exact) history = { title: exact.title, text: exact.text, line: e.thatDay(exact.title) };
    else if (other) {
      const title = e.otherYear(Number(other.date.slice(0, 4)), other.title);
      history = { title, text: other.text, line: title };
    }
    const parts = zonedParts(date, tz);
    const pad = (value) => String(value).padStart(2, "0");
    return {
      date: texts.specialDate.plainDate(date, tz),
      weekday: date.toLocaleDateString(texts.locale, { timeZone: tz, weekday: "long" }),
      time: texts.formatTime(date, tz),
      place: found.name,
      coords: texts.place.coords(place.latDeg, place.lonDeg),
      skyOf: e.skyOf(found.name),
      what,
      history,
      specialDate: e.specialDate,
      shortDate: `${pad(parts.day)} · ${pad(parts.month)} · ${parts.year}`,
      logo,
      brand: e.brand,
    };
  }

  return { importantAt, build };
}

/**
 * The round chart names only the 3 brightest things above the horizon (the
 * Sun, the Moon, planets or stars), a little bigger than usual. Each name
 * tries the right, the left, above and below, where it fits.
 */
function drawBrightestNames(ctx, size, hits) {
  const r = size.width / 2;
  const up = (hit) => Math.hypot(hit.x - r, hit.y - r) < r - 2; // inside the circle: above the horizon
  const brightest = hits
    .filter((hit) => (hit.kind === "star" || hit.kind === "body") && hit.name && up(hit))
    .sort((a, b) => a.mag - b.mag)
    .slice(0, CHART_NAMES);
  ctx.save();
  ctx.font = `600 13px ${FONT}`;
  ctx.fillStyle = "#E8EAF2";
  ctx.textBaseline = "middle";
  const gap = SKY_STYLE.bodies.label.gap;
  const height = 15;
  const overlaps = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
  const inside = (b) => b.x > 2 && b.x + b.w < 2 * r - 2 && Math.hypot(b.x + b.w / 2 - r, b.y + b.h / 2 - r) < r - 6;
  // The objects themselves are taken
  const taken = brightest.map(({ x, y, radius }) => ({
    x: x - radius - 1,
    y: y - radius - 1,
    w: 2 * radius + 2,
    h: 2 * radius + 2,
  }));
  for (const hit of brightest) {
    const w = ctx.measureText(hit.name).width;
    const { x, y, radius } = hit;
    const spots = [
      { x: x + radius + gap, y: y - height / 2 },
      { x: x - radius - gap - w, y: y - height / 2 },
      { x: x - w / 2, y: y - radius - gap - height },
      { x: x - w / 2, y: y + radius + gap },
    ].map((spot) => ({ ...spot, w, h: height }));
    const spot = spots.find((b) => inside(b) && !taken.some((t) => overlaps(b, t)));
    if (!spot) continue;
    taken.push(spot);
    ctx.fillText(hit.name, spot.x, spot.y + height / 2);
  }
  ctx.restore();
}
