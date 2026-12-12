/**
 * How the Sun, the Moon and the planets are turned as seen from the Earth
 * (step 39): where their north pole points, which of their meridians faces
 * us, where the Sun lights them from and how big they look. With it, Saturn's
 * rings, Jupiter's belts, Mars's dark regions and the Moon's seas are drawn
 * tilted the way they really are in the sky.
 *
 * Every direction is a unit vector in Astronomy Engine's J2000 equatorial
 * frame (EQJ). Functions used (checked against astronomy.d.ts of v2.1.19):
 * - GeoVector(body, date, aberration): from the Earth's center to the body
 * - RotationAxis(body, date): north pole and prime meridian angle W
 *   (IAU WGCCRE 2015 report), here at the moment its light left it
 * - Rotation_EQJ_HOR(date, observer) and HorizonFromVector: to alt/az
 * - Rotation_EQD_EQJ: the pole of date, for the position angle of the axis
 *
 * Checked against JPL Horizons (tests/astro/bodyOrientation.test.js).
 */

import {
  C_AUDAY,
  GeoVector,
  HorizonFromVector,
  KM_PER_AU,
  MakeTime,
  RotateVector,
  RotationAxis,
  Rotation_EQD_EQJ,
  Rotation_EQJ_HOR,
  Vector,
} from "astronomy-engine";
import { DEG_TO_RAD, RAD_TO_DEG, normalizeDeg } from "./angles.js";

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const times = (a, k) => a.map((v) => v * k);
const plus = (a, b) => a.map((v, i) => v + b[i]);
const unit = (a) => times(a, 1 / Math.hypot(...a));
const fromAstro = (v) => [v.x, v.y, v.z];

/**
 * Equatorial and polar radii in km, from the IAU WGCCRE 2015 report
 * (Archinal et al. 2018, table 5). Jupiter and Saturn are visibly flattened.
 */
export const RADIUS_KM = {
  Sun: { equatorial: 695700, polar: 695700 },
  Moon: { equatorial: 1737.4, polar: 1737.4 },
  Mercury: { equatorial: 2440.53, polar: 2438.26 },
  Venus: { equatorial: 6051.8, polar: 6051.8 },
  Mars: { equatorial: 3396.19, polar: 3376.2 },
  Jupiter: { equatorial: 71492, polar: 66854 },
  Saturn: { equatorial: 60268, polar: 54364 },
  Uranus: { equatorial: 25559, polar: 24973 },
  Neptune: { equatorial: 24764, polar: 24341 },
};

/**
 * @typedef {object} BodyOrientation
 * @property {string} id
 * @property {number[]} towardsBody from the Earth to the body
 * @property {number[]} towardsEarth from the body to the Earth
 * @property {number[]} north the body's north pole
 * @property {number[]} primeMeridian where its longitude 0 points (on its equator)
 * @property {number[]} towardsSun from the body to the Sun
 * @property {number[]} up across the line of sight, towards the body's north
 * @property {number[]} side across the line of sight, perpendicular to `up`
 * @property {number} subLatDeg planetocentric latitude of the disk's center
 *   (for Saturn, also how open its rings look: negative = we see their south face)
 * @property {number} subLonDeg east longitude of the disk's center
 * @property {number} litFraction lit part of the disk, 0 (new) to 1 (full)
 * @property {number} angRadiusArcsec apparent equatorial radius
 * @property {number} flattening polar / equatorial radius
 * @property {number} outlineRatio the outline's height / width, seen from this tilt
 */

/**
 * @param {string} bodyId one of RADIUS_KM's keys
 * @param {Date} date
 * @returns {BodyOrientation}
 */
export function bodyOrientation(bodyId, date) {
  const geo = fromAstro(GeoVector(bodyId, date, true));
  const distAu = Math.hypot(...geo);
  const towardsBody = times(geo, 1 / distAu);
  const towardsEarth = times(towardsBody, -1);

  // The body as it was when the light we see left it (Jupiter turns ~3° in 40 min)
  const emitted = new Date(date.getTime() - (distAu / C_AUDAY) * 86400000);
  const axis = RotationAxis(bodyId, emitted);
  const north = fromAstro(axis.north);
  // IAU: W is measured along the body's equator from the node of that
  // equator on the J2000 equator, towards the east
  const node = unit([-north[1], north[0], 0]);
  const w = axis.spin * DEG_TO_RAD;
  const primeMeridian = plus(times(node, Math.cos(w)), times(cross(north, node), Math.sin(w)));
  const east90 = cross(north, primeMeridian);

  const towardsSun =
    bodyId === "Sun" ? towardsEarth : unit(plus(fromAstro(GeoVector("Sun", date, true)), times(geo, -1)));
  const up = unit(plus(north, times(towardsBody, -dot(north, towardsBody))));
  const side = cross(up, towardsEarth);

  const { equatorial, polar } = RADIUS_KM[bodyId];
  const subLat = Math.asin(dot(towardsEarth, north));
  const flattening = polar / equatorial;
  return {
    id: bodyId,
    towardsBody,
    towardsEarth,
    north,
    primeMeridian,
    towardsSun,
    up,
    side,
    subLatDeg: subLat * RAD_TO_DEG,
    subLonDeg: normalizeDeg(Math.atan2(dot(towardsEarth, east90), dot(towardsEarth, primeMeridian)) * RAD_TO_DEG),
    litFraction: (1 + dot(towardsSun, towardsEarth)) / 2,
    angRadiusArcsec: Math.atan(equatorial / (distAu * KM_PER_AU)) * RAD_TO_DEG * 3600,
    flattening,
    outlineRatio: Math.sqrt(flattening ** 2 * Math.cos(subLat) ** 2 + Math.sin(subLat) ** 2),
  };
}

/** A point on the body's surface (planetocentric latitude, east longitude) as a unit vector. */
export function surfacePoint(orientation, latDeg, lonDeg) {
  const lat = latDeg * DEG_TO_RAD;
  const lon = lonDeg * DEG_TO_RAD;
  const { north, primeMeridian } = orientation;
  const east90 = cross(north, primeMeridian);
  return plus(
    plus(times(primeMeridian, Math.cos(lat) * Math.cos(lon)), times(east90, Math.cos(lat) * Math.sin(lon))),
    times(north, Math.sin(lat)),
  );
}

/**
 * Where a direction from the body's center falls on its disk: x along `side`,
 * y towards its south (like the canvas, y grows downwards), in equatorial
 * radii; z > 0 on the half that faces us.
 */
export function onDisk(orientation, direction) {
  return {
    x: dot(direction, orientation.side),
    y: -dot(direction, orientation.up),
    z: dot(direction, orientation.towardsEarth),
  };
}

/**
 * Position angle of the north pole: from the celestial north of date,
 * counterclockwise (towards the east), as JPL Horizons gives it ("NP.ang").
 */
export function poleAngleDeg(orientation, date) {
  const poleOfDate = fromAstro(RotateVector(Rotation_EQD_EQJ(date), new Vector(0, 0, 1, MakeTime(date))));
  const u = orientation.towardsBody;
  const celestialNorth = unit(plus(poleOfDate, times(u, -dot(poleOfDate, u))));
  const celestialEast = cross(poleOfDate, u);
  return normalizeDeg(
    Math.atan2(dot(orientation.north, celestialEast), dot(orientation.north, celestialNorth)) * RAD_TO_DEG,
  );
}

/**
 * Alt/az of the disk's center and of two points a hair away from it, along
 * `side` and towards the body's south: the renderer projects them to learn
 * which way the disk's x and y axes point on the screen.
 *
 * @param {BodyOrientation} orientation
 * @param {Date} date
 * @param {import("astronomy-engine").Observer} observer
 */
export function diskDirections(orientation, date, observer) {
  const rotation = Rotation_EQJ_HOR(date, observer);
  const time = MakeTime(date);
  const altAz = (v) => {
    const h = HorizonFromVector(RotateVector(rotation, new Vector(v[0], v[1], v[2], time)), "normal");
    return { altDeg: h.lat, azDeg: h.lon };
  };
  const step = 1e-5; // radians, about 2″
  const { towardsBody, side, up } = orientation;
  return {
    center: altAz(towardsBody),
    xAxis: altAz(plus(towardsBody, times(side, step))),
    yAxis: altAz(plus(towardsBody, times(up, -step))),
  };
}
