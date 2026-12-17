/**
 * Loads the satellites' orbits (step 27) from public/data/satellites.json,
 * written by scripts/data/fetch_satellites.py. In the published app that file is
 * refreshed every 6 hours by GitHub Actions. They come after the stars, so
 * the sky never waits for them.
 */

import { satelliteRecord } from "../astro/satellites.js";

/** @returns {Promise<Array<{id: string, catnr: number, record: ReturnType<typeof satelliteRecord>}>>} */
export async function loadSatellites() {
  const response = await fetch(`${import.meta.env.BASE_URL}data/satellites.json`);
  if (!response.ok) {
    throw new Error(`Could not load satellites.json (HTTP ${response.status})`);
  }
  const { satellites } = await response.json();
  return satellites.map(({ id, catnr, omm }) => ({ id, catnr, record: satelliteRecord(omm) }));
}
